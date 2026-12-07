import { NextResponse } from 'next/server';
import { BACKEND_URL, backendHeaders, backendSignal, relay, SLOW_BACKEND_TIMEOUT_MS, unreachable } from '../_lib/backend';

// Chat attachments: forwards one file (multipart) to the backend, which stores it
export const maxDuration = 60;

export async function POST(req: Request) {
  const form = await req.formData().catch(() => null);
  const file = form?.get('file');
  if (!(file instanceof File)) {
    return NextResponse.json({ error: 'Please choose a file to upload.' }, { status: 400 });
  }

  const body = new FormData();
  body.append('file', file, file.name);
  try {
    const res = await fetch(`${BACKEND_URL}/uploads`, {
      method: 'POST',
      headers: backendHeaders(req),
      body,
      cache: 'no-store',
      signal: backendSignal(req, SLOW_BACKEND_TIMEOUT_MS),
    });
    if (res.status === 413) {
      return NextResponse.json({ error: 'That file is too big. The limit is 10 MB.' }, { status: 413 });
    }
    return relay(res, 'Could not upload the file. Please try again.');
  } catch (error) {
    return unreachable(error);
  }
}
