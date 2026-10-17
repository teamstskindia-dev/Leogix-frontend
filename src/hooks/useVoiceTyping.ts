'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

const MAX_SECONDS = 60;
const SAMPLE_RATE = 16_000;

const subscribe = () => () => {};
const canRecord = () =>
  typeof window !== 'undefined' && !!navigator.mediaDevices?.getUserMedia && typeof MediaRecorder !== 'undefined';

/** Recorded clip (webm/ogg/mp4, depending on the browser) → 16 kHz mono 16-bit WAV, base64. */
async function toWavBase64(blob: Blob): Promise<string> {
  const ctx = new AudioContext();
  try {
    const decoded = await ctx.decodeAudioData(await blob.arrayBuffer());
    const frames = Math.ceil(decoded.duration * SAMPLE_RATE);
    const offline = new OfflineAudioContext(1, Math.max(frames, 1), SAMPLE_RATE);
    const source = offline.createBufferSource();
    source.buffer = decoded;
    source.connect(offline.destination);
    source.start();
    const samples = (await offline.startRendering()).getChannelData(0);

    const buffer = new ArrayBuffer(44 + samples.length * 2);
    const view = new DataView(buffer);
    const text = (offset: number, s: string) => [...s].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));
    text(0, 'RIFF');
    view.setUint32(4, 36 + samples.length * 2, true);
    text(8, 'WAVE');
    text(12, 'fmt ');
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true); // PCM
    view.setUint16(22, 1, true); // mono
    view.setUint32(24, SAMPLE_RATE, true);
    view.setUint32(28, SAMPLE_RATE * 2, true);
    view.setUint16(32, 2, true);
    view.setUint16(34, 16, true);
    text(36, 'data');
    view.setUint32(40, samples.length * 2, true);
    for (let i = 0; i < samples.length; i++) {
      const s = Math.max(-1, Math.min(1, samples[i]));
      view.setInt16(44 + i * 2, s < 0 ? s * 0x8000 : s * 0x7fff, true);
    }

    const bytes = new Uint8Array(buffer);
    let binary = '';
    for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
    return btoa(binary);
  } finally {
    void ctx.close();
  }
}

/**
 * Voice typing like ChatGPT: record a clip (up to a minute), then the server writes it down with an
 * audio model. Works for Indian English and Hinglish, which the browser's own recogniser handles poorly.
 */
export function useVoiceTyping(onText: (text: string) => void) {
  const isSupported = useSyncExternalStore(subscribe, canRecord, () => false);
  const [isListening, setIsListening] = useState(false);
  const [isTranscribing, setIsTranscribing] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const discardRef = useRef(false);
  const onTextRef = useRef(onText);

  useEffect(() => {
    onTextRef.current = onText;
  });

  const stop = useCallback(() => {
    clearInterval(timerRef.current);
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
  }, []);

  /** Stop without transcribing (e.g. the message was sent while recording). */
  const cancel = useCallback(() => {
    discardRef.current = true;
    stop();
  }, [stop]);

  const start = useCallback(async () => {
    if (recorderRef.current) return;
    setError(null);
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
    } catch (err) {
      const name = (err as DOMException)?.name;
      setError(
        name === 'NotAllowedError'
          ? 'Microphone access is blocked. Allow it from the lock icon in the address bar.'
          : 'No microphone was found.',
      );
      return;
    }

    const recorder = new MediaRecorder(stream);
    const chunks: Blob[] = [];
    discardRef.current = false;
    recorder.ondataavailable = (e) => e.data.size && chunks.push(e.data);
    recorder.onstop = async () => {
      stream.getTracks().forEach((t) => t.stop());
      recorderRef.current = null;
      setIsListening(false);
      if (discardRef.current || chunks.length === 0) return;
      setIsTranscribing(true);
      try {
        const audio = await toWavBase64(new Blob(chunks, { type: recorder.mimeType }));
        const res = await fetch('/api/transcribe', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ audio, format: 'wav' }),
        });
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Couldn't catch that. Please try again.");
        if (typeof data.text === 'string' && data.text.trim()) onTextRef.current(data.text.trim());
        else setError("Didn't catch anything. Try speaking a bit closer to the mic.");
      } catch (err) {
        setError((err as Error).message || "Couldn't catch that. Please try again.");
      } finally {
        setIsTranscribing(false);
      }
    };

    recorderRef.current = recorder;
    recorder.start();
    setSeconds(0);
    setIsListening(true);
    const startedAt = Date.now();
    timerRef.current = setInterval(() => {
      const s = Math.floor((Date.now() - startedAt) / 1000);
      setSeconds(s);
      if (s >= MAX_SECONDS) stop();
    }, 250);
  }, [stop]);

  // Stop the microphone if the input goes away (e.g. switching chats)
  useEffect(
    () => () => {
      clearInterval(timerRef.current);
      discardRef.current = true;
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    },
    [],
  );

  return { isSupported, isListening, isTranscribing, seconds, error, start, stop, cancel, clearError: () => setError(null) };
}
