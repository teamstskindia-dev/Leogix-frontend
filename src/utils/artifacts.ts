import { CodeArtifact } from '@/types';
import { isFileType } from './files';

// Like Claude: short snippets stay inline in the chat; only long pieces go to the side canvas.
export const LONG_CODE_LINES = 20;
export const LONG_DOCUMENT_CHARS = 1200;
export const LONG_DOCUMENT_LINES = 30;

// The system prompt asks the model to wrap emails, letters, posts, etc. in ```document blocks
export const DOCUMENT_LANG = 'document';

const EXTENSIONS: Record<string, string> = {
  typescript: 'ts', ts: 'ts', tsx: 'tsx',
  javascript: 'js', js: 'js', jsx: 'jsx',
  python: 'py', py: 'py',
  bash: 'sh', sh: 'sh', shell: 'sh', zsh: 'sh', powershell: 'ps1',
  html: 'html', css: 'css', scss: 'scss',
  sql: 'sql', json: 'json', yaml: 'yml', yml: 'yml', xml: 'xml',
  java: 'java', kotlin: 'kt', go: 'go', rust: 'rs', c: 'c', cpp: 'cpp', csharp: 'cs', cs: 'cs',
  php: 'php', ruby: 'rb', swift: 'swift', dart: 'dart',
  markdown: 'md', md: 'md', dockerfile: 'Dockerfile',
};

const LANGUAGE_NAMES: Record<string, string> = {
  ts: 'TypeScript', typescript: 'TypeScript', tsx: 'React (TSX)', jsx: 'React (JSX)',
  js: 'JavaScript', javascript: 'JavaScript', py: 'Python', python: 'Python',
  bash: 'Shell', sh: 'Shell', shell: 'Shell', html: 'HTML', css: 'CSS', sql: 'SQL',
  json: 'JSON', yaml: 'YAML', yml: 'YAML', csharp: 'C#', cs: 'C#', cpp: 'C++', php: 'PHP',
  text: 'Text',
};

export function isLongCode(code: string) {
  return code.split('\n').length > LONG_CODE_LINES;
}

export function isLongDocument(text: string) {
  return text.length > LONG_DOCUMENT_CHARS || text.split('\n').length > LONG_DOCUMENT_LINES;
}

// "# Leave Request Email\n\nSubject: ..." -> { title: 'Leave Request Email', body: 'Subject: ...' }
export function splitDocumentTitle(text: string): { title: string; body: string } {
  const match = text.match(/^\s*#{1,3}\s+(.+)\n?/);
  if (!match) return { title: 'Document', body: text.trim() };
  return { title: match[1].trim(), body: text.slice(match[0].length).trim() };
}

// Plain text for pasting into Gmail / LinkedIn / WhatsApp: drop Markdown syntax
export function markdownToPlainText(md: string): string {
  return md
    .replace(/^#{1,6}\s+/gm, '')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/(^|[^*])\*(?!\s)(.+?)\*(?!\*)/g, '$1$2')
    .replace(/`([^`]+)`/g, '$1')
    .replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)')
    .replace(/^>\s?/gm, '')
    .replace(/^\s*[-*+]\s+/gm, '• ')
    .trim();
}

function slugify(text: string) {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'document'
  );
}

/**
 * Finds the long code blocks and long documents in a reply. Ids are derived from the
 * message id so the same block always maps to the same artifact.
 */
export function extractArtifacts(content: string, idPrefix = 'art'): CodeArtifact[] {
  const fenceRegex = /```([\w+#.-]*)[^\n]*\n([\s\S]*?)```/g;
  const artifacts: CodeArtifact[] = [];
  let match: RegExpExecArray | null;
  let codeCount = 0;

  while ((match = fenceRegex.exec(content)) !== null) {
    const lang = (match[1] || '').toLowerCase();
    const body = match[2].replace(/\n$/, '');
    const index = artifacts.length;
    // Files (Excel, CSV, PDF, Word, PowerPoint) get their own download card, not the canvas
    if (isFileType(lang)) continue;

    if (lang === DOCUMENT_LANG) {
      if (!isLongDocument(body)) continue;
      const { title } = splitDocumentTitle(body);
      artifacts.push({
        id: `${idPrefix}-${index}`,
        kind: 'document',
        title,
        filename: `${slugify(title)}.md`,
        language: 'markdown',
        code: body,
        version: 1,
        description: 'Document',
      });
      continue;
    }

    if (!isLongCode(body)) continue;
    codeCount++;
    const ext = EXTENSIONS[lang] || 'txt';
    const label = lang || 'text';
    const languageName = LANGUAGE_NAMES[label] || label.charAt(0).toUpperCase() + label.slice(1);
    artifacts.push({
      id: `${idPrefix}-${index}`,
      kind: 'code',
      title: `${languageName} code`,
      filename: ext === 'Dockerfile' ? 'Dockerfile' : `snippet-${codeCount}.${ext}`,
      language: label,
      code: body,
      version: 1,
      description: `${body.split('\n').length} lines`,
      previewType: lang === 'html' ? 'html' : undefined,
    });
  }

  return artifacts;
}

export function findArtifactForBlock(artifacts: CodeArtifact[] | undefined, body: string) {
  if (!artifacts?.length) return undefined;
  const normalized = body.replace(/\n$/, '');
  return artifacts.find((a) => a.code === normalized);
}
