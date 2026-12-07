// Builds the backend /ai/chat payload. The system prompt is added by the backend, so only
// user/assistant turns are forwarded here.
// Must match CLIENT_HISTORY_WINDOW in the backend (conversation-memory.service.ts): older turns
// reach the model through the chat's running summary instead
const MAX_HISTORY = 20;
const MAX_MESSAGE_CHARS = 30000;
// Older turns are trimmed harder so a long chat doesn't make every message expensive
const RECENT_FULL = 6;
const OLDER_MESSAGE_CHARS = 4000;

// Matches MAX_ATTACHMENTS_PER_MESSAGE in the backend
const MAX_ATTACHMENTS = 5;

const attachmentIdsOf = (value: unknown): string[] =>
  Array.isArray(value) ? value.filter((id): id is string => typeof id === 'string' && id.length <= 64).slice(0, MAX_ATTACHMENTS) : [];

export interface ChatRequestBody {
  message?: unknown;
  attachmentIds?: unknown;
  model?: unknown;
  history?: unknown;
  conversationId?: unknown;
  projectId?: unknown;
  regenerate?: unknown;
  timeZone?: unknown;
  mode?: unknown;
  imageOptions?: unknown;
  videoOptions?: unknown;
}

export function buildChatPayload(body: ChatRequestBody) {
  const message = typeof body.message === 'string' ? body.message.trim() : '';
  const attachmentIds = attachmentIdsOf(body.attachmentIds);
  // A message can be just a file ("what's in this photo" is implied)
  if (!message && !attachmentIds.length) return null;

  const history = Array.isArray(body.history) ? body.history : [];
  const messages: { role: string; content: string; attachmentIds?: string[] }[] = history
    .filter(
      (m): m is { role: string; content: string; attachmentIds?: unknown } =>
        !!m && typeof m.content === 'string' && (m.content.trim() !== '' || attachmentIdsOf(m.attachmentIds).length > 0),
    )
    .slice(-MAX_HISTORY)
    // Backend rejects any single message over 32k chars; trim long old replies instead of failing
    .map((m, i, all) => {
      const role = m.role === 'user' ? 'user' : 'assistant';
      const ids = role === 'user' ? attachmentIdsOf(m.attachmentIds) : [];
      return {
        role,
        content: m.content.slice(0, i >= all.length - RECENT_FULL ? MAX_MESSAGE_CHARS : OLDER_MESSAGE_CHARS),
        ...(ids.length ? { attachmentIds: ids } : {}),
      };
    });
  messages.push({ role: 'user', content: message, ...(attachmentIds.length ? { attachmentIds } : {}) });

  const payload: Record<string, unknown> = { messages };
  if (typeof body.model === 'string' && body.model) payload.model = body.model;
  if (typeof body.conversationId === 'string' && body.conversationId) {
    payload.conversationId = body.conversationId;
  }
  // A new chat started inside a project (the backend checks it is the user's)
  if (typeof body.projectId === 'string' && /^[0-9a-f-]{36}$/i.test(body.projectId)) payload.projectId = body.projectId;
  if (body.regenerate === true) payload.regenerate = true;
  // "Create image" in the composer: the backend creates a picture from this message
  if (body.mode === 'image') {
    payload.mode = 'image';
    // Style / shape picked in the composer (only the known values)
    const o = (body.imageOptions ?? {}) as { style?: unknown; aspectRatio?: unknown };
    const options: Record<string, string> = {};
    if (typeof o.style === 'string' && ['photo', 'text', 'illustration', 'logo'].includes(o.style)) options.style = o.style;
    if (typeof o.aspectRatio === 'string' && ['1:1', '16:9', '9:16', '4:3', '3:4'].includes(o.aspectRatio)) options.aspectRatio = o.aspectRatio;
    if (Object.keys(options).length) payload.imageOptions = options;
  }
  // "Create video" in the composer: the backend makes a short clip from this message
  if (body.mode === 'video') {
    const o = (body.videoOptions ?? {}) as {
      aspectRatio?: unknown;
      gif?: unknown;
      audio?: unknown;
      style?: unknown;
      camera?: unknown;
    };
    // "Create GIF" is the video panel with the GIF format: a looping GIF made from a short clip
    payload.mode = o.gif === true ? 'gif' : 'video';
    const videoOpts: Record<string, unknown> = {};
    if (typeof o.aspectRatio === 'string' && ['16:9', '9:16', '1:1'].includes(o.aspectRatio)) videoOpts.aspectRatio = o.aspectRatio;
    if (typeof o.audio === 'boolean') videoOpts.audio = o.audio;
    if (typeof o.style === 'string' && ['realistic', 'cinematic', 'vintage', 'animation'].includes(o.style)) videoOpts.style = o.style;
    if (typeof o.camera === 'string' && ['auto', 'static', 'dolly', 'drone', 'orbit', 'pan'].includes(o.camera)) videoOpts.camera = o.camera;
    if (Object.keys(videoOpts).length) payload.videoOptions = videoOpts;
  }
  // e.g. "Asia/Kolkata", so date/time answers use the user's clock
  if (typeof body.timeZone === 'string' && body.timeZone.length <= 64) payload.timeZone = body.timeZone;
  return payload;
}
