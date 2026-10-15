// Builds the backend /ai/chat payload. The system prompt is added by the backend, so only
// user/assistant turns are forwarded here.
const MAX_HISTORY = 10;
const MAX_MESSAGE_CHARS = 30000;

export interface ChatRequestBody {
  message?: unknown;
  model?: unknown;
  history?: unknown;
  conversationId?: unknown;
  regenerate?: unknown;
  timeZone?: unknown;
}

export function buildChatPayload(body: ChatRequestBody) {
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  if (!message) return null;

  const history = Array.isArray(body.history) ? body.history : [];
  const messages = history
    .filter(
      (m): m is { role: string; content: string } =>
        !!m && typeof m.content === 'string' && m.content.trim() !== '',
    )
    .slice(-MAX_HISTORY)
    // Backend rejects any single message over 32k chars; trim long old replies instead of failing
    .map((m) => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: m.content.slice(0, MAX_MESSAGE_CHARS),
    }));
  messages.push({ role: 'user', content: message });

  const payload: Record<string, unknown> = { messages };
  if (typeof body.model === 'string' && body.model) payload.model = body.model;
  if (typeof body.conversationId === 'string' && body.conversationId) {
    payload.conversationId = body.conversationId;
  }
  if (body.regenerate === true) payload.regenerate = true;
  // e.g. "Asia/Kolkata", so date/time answers use the user's clock
  if (typeof body.timeZone === 'string' && body.timeZone.length <= 64) payload.timeZone = body.timeZone;
  return payload;
}
