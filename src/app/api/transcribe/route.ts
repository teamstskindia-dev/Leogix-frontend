import { proxy } from '../_lib/backend';

// Voice typing: forwards the recorded clip (base64 WAV) to the backend for transcription
export const maxDuration = 60;

export async function POST(req: Request) {
  const body = await req.json().catch(() => ({}));
  return proxy(req, '/ai/transcribe', { method: 'POST', body, fallbackError: "Couldn't catch that. Please try again." });
}
