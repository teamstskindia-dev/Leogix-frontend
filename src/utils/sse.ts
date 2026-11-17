// Parses a Server-Sent Events body into JSON payloads. Network chunks can split an event
// anywhere, so text is buffered until a full event (terminated by a blank line) arrives.
export async function* readSSE<T = Record<string, unknown>>(
  body: ReadableStream<Uint8Array>,
): AsyncGenerator<T> {
  const reader = body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';

  const parseEvent = (raw: string): T | null => {
    const data = raw
      .split('\n')
      .filter((line) => line.startsWith('data:'))
      .map((line) => line.slice(5).trimStart())
      .join('\n');
    if (!data) return null;
    try {
      return JSON.parse(data) as T;
    } catch {
      console.warn('Skipping malformed SSE event:', data);
      return null;
    }
  };

  try {
    while (true) {
      const { value, done } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true }).replace(/\r\n/g, '\n');

      let boundary = buffer.indexOf('\n\n');
      while (boundary !== -1) {
        const event = parseEvent(buffer.slice(0, boundary));
        buffer = buffer.slice(boundary + 2);
        if (event) yield event;
        boundary = buffer.indexOf('\n\n');
      }
    }
    const tail = parseEvent(buffer + decoder.decode());
    if (tail) yield tail;
  } finally {
    try {
      await reader.cancel();
    } catch {}
    reader.releaseLock();
  }
}
