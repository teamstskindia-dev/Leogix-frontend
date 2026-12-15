export type AppMode = 'chat' | 'code';

export const DATE_GROUPS = ['Today', 'Yesterday', 'Previous 7 Days', 'Previous 30 Days', 'Older'] as const;
export type DateGroup = (typeof DATE_GROUPS)[number];

export interface Workspace {
  id: string;
  name: string;
  slug: string;
  initials: string;
  tier: 'Enterprise' | 'Team' | 'Pro';
  active: boolean;
}

export interface Session {
  id: string;
  title: string;
  mode: AppMode;
  timestamp: string;
  dateGroup: DateGroup;
  pinned?: boolean;
  // The project (folder) the chat is in; such chats show inside the project, not in the main list
  projectId?: string | null;
  modelId: string;
  previewSnippet: string;
}

/** A folder of chats with its own instructions and files (like ChatGPT / Claude Projects). */
export interface Project {
  id: string;
  name: string;
  instructions?: string | null;
  chatCount?: number;
  fileCount?: number;
  updatedAt: string;
}

export interface CodeArtifact {
  id: string;
  title: string;
  filename: string;
  language: string;
  code: string;
  description: string;
  version: number;
  // 'document' = written deliverable (email, letter, post...) rendered as formatted text
  kind?: 'code' | 'document';
  previewType?: 'component' | 'html' | 'terminal' | 'diagram';
  previewHtml?: string;
  terminalLogs?: string[];
}

/** A file the user attached to a message (stored by the backend). */
export interface Attachment {
  id: string;
  name: string;
  kind: 'image' | 'pdf' | 'document' | string;
  mimeType: string;
  size: number;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  // Files sent with a user message
  attachments?: Attachment[];
  timestamp: string;
  model?: string;
  tokenCount?: number;
  latencyMs?: number;
  artifacts?: CodeArtifact[];
  // Model's streamed thinking (shown in a collapsible "Thinking" block, never sent back as history)
  reasoning?: string;
  thinkingMs?: number;
  // Shown under the reply, e.g. when the plan's budget limited which model could answer
  notice?: string;
  // Error notices are shown in the chat but never sent back to the model as history
  isError?: boolean;
  // Live web search: true while results are being fetched; then the pages the answer used
  searching?: boolean;
  sources?: { title: string; url: string }[];
  // A picture is being created for this reply (its files arrive in `attachments`)
  generatingImage?: boolean;
  // Sent with "Create image": regenerating creates a picture again (with the same style / shape)
  imageRequest?: boolean;
  imageOptions?: { style?: string; aspectRatio?: string };
  // What is being made, e.g. "Creating a wide illustration…"
  imageLabel?: string;
  // The picture was drawn from the answer above it ("correct this and give the image"): it is
  // shown after the text, not before it
  imagesAfterText?: boolean;
  // A video clip is being made (its file arrives in `attachments`); takes 30 seconds to a few minutes
  generatingVideo?: boolean;
  videoLabel?: string;
  // What is being made is a GIF, not a video (the progress text says so)
  videoGif?: boolean;
  // When the clip was started, for the "0:42" timer
  videoStartedAt?: number;
  // Sent with "Create video": regenerating makes a video again (with the same shape)
  videoRequest?: boolean;
  videoOptions?: {
    aspectRatio?: string;
    gif?: boolean;
    audio?: boolean;
    style?: 'realistic' | 'cinematic' | 'vintage' | 'animation';
    camera?: 'auto' | 'static' | 'dolly' | 'drone' | 'orbit' | 'pan';
  };
  // A harder question: show "Thinking" (with a timer) even if the model shares no thinking text
  thinking?: boolean;
  // What Leo is doing before the answer starts ("Looking at your image", "Writing the code")
  statusLabel?: string;
  // When the reply was asked for, for the "12s" timer while it is on its way
  pendingSince?: number;
  // A reply received in this session: shown with a typing effect (saved history appears at once)
  animate?: boolean;
  // Id the reply was saved under (a reply streamed in this visit has a temporary `id`)
  savedId?: string;
  // The user's thumbs up / down on this reply
  feedback?: 'up' | 'down';
}

export interface AIModel {
  id: string;
  name: string;
  shortName: string;
  provider: 'Groq' | 'Anthropic' | 'OpenAI' | 'Google' | 'DeepSeek' | string;
  contextWindow: string;
  latencyAvg: string;
  badge?: string;
  category: 'text' | 'multimodal';
}

export interface ImageAsset {
  id: string;
  prompt: string;
  negativePrompt?: string;
  aspectRatio: '1:1' | '16:9' | '9:16' | '4:3' | '21:9';
  model: string;
  steps: number;
  guidanceScale: number;
  seed: number;
  status: 'generating' | 'completed' | 'failed';
  progress: number;
  url: string;
  createdAt: string;
  dimensions: string;
  isFavorite?: boolean;
}

export interface VideoJob {
  id: string;
  prompt: string;
  duration: '4s' | '8s' | '16s';
  motionScore: number;
  aspectRatio: '16:9' | '9:16' | '1:1';
  status: 'queued' | 'rendering' | 'completed' | 'failed';
  queuePosition: number;
  progress: number;
  renderTimer: string;
  totalEstimatedTime: string;
  eta: string;
  fps: number;
  resolution: string;
  videoUrl?: string;
  thumbnailUrl: string;
  createdAt: string;
  logs: string[];
}
