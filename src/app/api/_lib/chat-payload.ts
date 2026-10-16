// Builds the backend /ai/chat payload. The system prompt is added by the backend, so only
// user/assistant turns are forwarded here.
// Must match CLIENT_HISTORY_WINDOW in the backend (conversation-memory.service.ts): older turns
// reach the model through the chat's running summary instead
const MAX_HISTORY = 20;
const MAX_MESSAGE_CHARS = 30000;
// Older turns are trimmed harder so a long chat doesn't make every message expensive
const RECENT_FULL = 6;
const OLDER_MESSAGE_CHARS = 4000;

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
    .map((m, i, all) => ({
      role: m.role === 'user' ? 'user' : 'assistant',
      content: m.content.slice(0, i >= all.length - RECENT_FULL ? MAX_MESSAGE_CHARS : OLDER_MESSAGE_CHARS),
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
