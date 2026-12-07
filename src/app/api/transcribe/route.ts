import { proxy, SLOW_BACKEND_TIMEOUT_MS } from '../_lib/backend';

// Voice typing: forwards the recorded clip (base64 WAV) to the backend for transcription
export const maxDuration = 60;

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return proxy(req, '/ai/transcribe', { method: 'POST', body, timeoutMs: SLOW_BACKEND_TIMEOUT_MS, fallbackError: "Couldn't catch that. Please try again." });
}
