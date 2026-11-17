'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';

const MAX_SECONDS = 60;
const SAMPLE_RATE = 16_000;
// Bars in the live waveform, and how often a new one is added (ms)
export const WAVE_BARS = 48;
const WAVE_STEP_MS = 70;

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
  // Loudness of the last WAVE_BARS moments (0-1), newest last: drawn as a moving waveform
  const [levels, setLevels] = useState<number[]>(() => Array(WAVE_BARS).fill(0));
  const meterRef = useRef<{ ctx: AudioContext; frame: number } | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const timerRef = useRef<ReturnType<typeof setInterval> | undefined>(undefined);
  const discardRef = useRef(false);
  const onTextRef = useRef(onText);

  useEffect(() => {
    onTextRef.current = onText;
  });

  const stopMeter = useCallback(() => {
    const meter = meterRef.current;
    meterRef.current = null;
    if (!meter) return;
    cancelAnimationFrame(meter.frame);
    void meter.ctx.close().catch(() => undefined);
  }, []);

  /** Reads the microphone's loudness while recording, like ChatGPT's moving waveform. */
  const startMeter = useCallback((stream: MediaStream) => {
    try {
      const ctx = new AudioContext();
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 512;
      ctx.createMediaStreamSource(stream).connect(analyser);
      const samples = new Uint8Array(analyser.fftSize);
      let last = 0;
      const meter = { ctx, frame: 0 };
      const tick = (now: number) => {
        if (meterRef.current !== meter) return;
        if (now - last >= WAVE_STEP_MS) {
          last = now;
          analyser.getByteTimeDomainData(samples);
          let sum = 0;
          for (const v of samples) sum += ((v - 128) / 128) ** 2;
          // Speech is quiet in raw numbers: scale it up so a normal voice fills the bar
          const level = Math.min(1, Math.sqrt(sum / samples.length) * 4.5);
          setLevels((prev) => [...prev.slice(1), level]);
        }
        meter.frame = requestAnimationFrame(tick);
      };
      meterRef.current = meter;
      meter.frame = requestAnimationFrame(tick);
    } catch {
      // No waveform (very old browser): recording still works
    }
  }, []);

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
      stopMeter();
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
    setLevels(Array(WAVE_BARS).fill(0));
    startMeter(stream);
    setIsListening(true);
    const startedAt = Date.now();
    timerRef.current = setInterval(() => {
      const s = Math.floor((Date.now() - startedAt) / 1000);
      setSeconds(s);
      if (s >= MAX_SECONDS) stop();
    }, 250);
  }, [stop, startMeter, stopMeter]);

  // Stop the microphone if the input goes away (e.g. switching chats)
  useEffect(
    () => () => {
      clearInterval(timerRef.current);
      discardRef.current = true;
      stopMeter();
      if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    },
    [stopMeter],
  );

  return { isSupported, isListening, isTranscribing, seconds, levels, error, start, stop, cancel, clearError: () => setError(null) };
}
