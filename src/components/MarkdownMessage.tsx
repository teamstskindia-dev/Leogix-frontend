'use client';

import React from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import rehypeKatex from 'rehype-katex';
import 'katex/dist/katex.min.css';
import { FileText, Code2, PanelRightOpen, Image as ImageIcon, Download, LoaderCircle } from 'lucide-react';
import { FileCard, useFileDownload } from './FileCard';
import { isFileType } from '@/utils/files';
import { CodeArtifact } from '@/types';
import { CopyButton } from './CopyButton';
import { highlightCode } from '@/utils/highlight';
import {
  DOCUMENT_LANG,
  findArtifactForBlock,
  markdownToPlainText,
  splitDocumentTitle,
} from '@/utils/artifacts';

interface MarkdownMessageProps {
  content: string;
  // Long blocks of this message that live in the canvas (rendered as compact cards)
  artifacts?: CodeArtifact[];
  onOpenArtifact?: (artifact: CodeArtifact) => void;
  // The reply is still coming in (a presentation can't be downloaded yet)
  writing?: boolean;
}

// ---------- Fenced blocks ----------

const CodeBlock: React.FC<{ lang: string; code: string }> = ({ lang, code }) => (
  <div className="my-4 rounded-xl overflow-hidden border border-gray-200 dark:border-zinc-800 bg-gray-50 dark:bg-[#121215] not-prose">
    <div className="flex items-center justify-between pl-4 pr-1.5 py-1 bg-gray-100/80 dark:bg-zinc-800/50 border-b border-gray-200 dark:border-zinc-800">
      <span className="text-xs font-mono text-gray-500 dark:text-zinc-400">{lang || 'text'}</span>
      <CopyButton text={code} />
    </div>
    <pre className="p-4 text-[13px] leading-6 font-mono overflow-x-auto">
      <code
        className="hljs text-gray-800 dark:text-zinc-200"
        dangerouslySetInnerHTML={{ __html: highlightCode(code, lang) }}
      />
    </pre>
  </div>
);

// Short written deliverable (email, message, post...) shown inline in a box with Copy,
// and downloadable as PDF or Word
const DocumentBlock: React.FC<{ text: string }> = ({ text }) => {
  const { title, body } = splitDocumentTitle(text);
  const { busy, error, download } = useFileDownload();
  const asFile = `# ${title}\n\n${body}`;
  return (
    <div className="my-4 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-[#1c1c20] shadow-xs overflow-hidden">
      <div className="flex items-center justify-between pl-4 pr-1.5 py-1.5 border-b border-gray-200 dark:border-zinc-800 bg-gray-50 dark:bg-zinc-800/40">
        <div className="flex items-center gap-2 min-w-0">
          <FileText className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />
          <span className="text-sm font-medium text-gray-900 dark:text-zinc-100 truncate">{title}</span>
        </div>
        <div className="flex items-center gap-0.5 shrink-0">
          {(['pdf', 'docx'] as const).map((type) => (
            <button
              key={type}
              type="button"
              onClick={() => void download(type, asFile)}
              disabled={!!busy}
              title={`Download as ${type === 'pdf' ? 'PDF' : 'Word'}`}
              className="flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-gray-500 hover:bg-gray-200/60 hover:text-gray-900 disabled:opacity-50 dark:text-zinc-400 dark:hover:bg-zinc-700/60 dark:hover:text-zinc-100"
            >
              {busy === type ? <LoaderCircle className="w-3 h-3 animate-spin" /> : <Download className="w-3 h-3" />}
              {type === 'pdf' ? 'PDF' : 'Word'}
            </button>
          ))}
          <CopyButton text={markdownToPlainText(body)} />
        </div>
      </div>
      {error && <p className="px-4 pt-2 text-xs text-rose-600 dark:text-rose-400">{error}</p>}
      <div className="px-5 py-4">
        <MarkdownBody content={body} />
      </div>
    </div>
  );
};

// Long code / document: compact card that opens the canvas (Claude-style)
const ArtifactCard: React.FC<{ artifact: CodeArtifact; onOpen?: (a: CodeArtifact) => void }> = ({
  artifact,
  onOpen,
}) => {
  const isDoc = artifact.kind === 'document';
  const Icon = isDoc ? FileText : Code2;
  const copyText = isDoc ? markdownToPlainText(splitDocumentTitle(artifact.code).body) : artifact.code;
  const subtitle = isDoc
    ? `Document · ${artifact.code.split(/\s+/).length} words`
    : `${artifact.language} · ${artifact.code.split('\n').length} lines`;

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={() => onOpen?.(artifact)}
      onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && onOpen?.(artifact)}
      className="group my-4 flex items-center justify-between gap-3 p-3 rounded-xl border border-gray-200 dark:border-zinc-800 bg-white dark:bg-[#1c1c20] hover:border-orange-500/50 hover:bg-gray-50 dark:hover:bg-zinc-800/50 cursor-pointer transition-colors shadow-xs"
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-10 h-10 rounded-lg bg-orange-500/10 text-orange-600 dark:text-orange-400 flex items-center justify-center shrink-0">
          <Icon className="w-5 h-5" />
        </div>
        <div className="min-w-0">
          <div className="text-sm font-medium text-gray-900 dark:text-zinc-100 truncate">{artifact.title}</div>
          <div className="text-xs text-gray-500 dark:text-zinc-400 truncate">{subtitle}</div>
        </div>
      </div>
      <div className="flex items-center gap-1 shrink-0">
        <CopyButton text={copyText} />
        <span className="hidden sm:flex items-center gap-1.5 px-2 py-1 rounded-md text-xs font-medium text-gray-600 dark:text-zinc-300 group-hover:text-orange-600 dark:group-hover:text-orange-400">
          <PanelRightOpen className="w-3.5 h-3.5" />
          Open
        </span>
      </div>
    </div>
  );
};

// ---------- Markdown element styles ----------

function baseComponents(
  artifacts?: CodeArtifact[],
  onOpenArtifact?: (a: CodeArtifact) => void,
  writing?: boolean,
): Components {
  return {
    p: ({ children }) => <p className="my-3 first:mt-0 last:mb-0 leading-7">{children}</p>,
    h1: ({ children }) => <h1 className="text-2xl font-semibold tracking-tight mt-6 mb-3 first:mt-0">{children}</h1>,
    h2: ({ children }) => <h2 className="text-xl font-semibold tracking-tight mt-6 mb-3 first:mt-0">{children}</h2>,
    h3: ({ children }) => <h3 className="text-lg font-semibold mt-5 mb-2 first:mt-0">{children}</h3>,
    h4: ({ children }) => <h4 className="text-base font-semibold mt-4 mb-2 first:mt-0">{children}</h4>,
    ul: ({ children }) => (
      <ul className="my-3 pl-6 list-disc marker:text-gray-400 dark:marker:text-zinc-500 space-y-1.5">{children}</ul>
    ),
    ol: ({ children, start }) => (
      <ol
        start={start}
        className="my-3 pl-6 list-decimal marker:text-gray-500 dark:marker:text-zinc-400 marker:font-medium space-y-1.5"
      >
        {children}
      </ol>
    ),
    li: ({ children }) => <li className="pl-1 leading-7 [&>ul]:my-1.5 [&>ol]:my-1.5 [&>p]:my-1">{children}</li>,
    // Images in AI replies are never loaded automatically: models can invent URLs (broken
    // images) and remote images can track viewers. Show a clearly labelled link instead.
    img: ({ src, alt }) => {
      const url = typeof src === 'string' ? src : '';
      let host = '';
      try {
        host = /^https?:\/\//i.test(url) ? new URL(url).hostname : '';
      } catch {}
      const label = alt?.trim() || 'Image';
      return host ? (
        <a
          href={url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          className="inline-flex items-center gap-1.5 max-w-full px-2.5 py-1 rounded-lg border border-gray-200 dark:border-zinc-700 text-sm text-gray-700 dark:text-zinc-300 hover:bg-gray-50 dark:hover:bg-zinc-800 no-underline align-middle"
          title={url}
        >
          <ImageIcon className="w-4 h-4 shrink-0 text-gray-400" />
          <span className="truncate">{label}</span>
          <span className="shrink-0 text-xs text-gray-400">· {host}</span>
        </a>
      ) : (
        <span className="italic text-gray-500 dark:text-zinc-400">[{label}]</span>
      );
    },
    a: ({ href, children }) => (
      <a
        href={href}
        target="_blank"
        rel="noopener noreferrer"
        className="text-orange-600 dark:text-orange-400 underline underline-offset-2 decoration-orange-600/30 hover:decoration-orange-600"
      >
        {children}
      </a>
    ),
    strong: ({ children }) => <strong className="font-semibold text-gray-900 dark:text-zinc-50">{children}</strong>,
    blockquote: ({ children }) => (
      <blockquote className="my-4 border-l-[3px] border-gray-300 dark:border-zinc-600 pl-4 text-gray-600 dark:text-zinc-400">
        {children}
      </blockquote>
    ),
    hr: () => <hr className="my-6 border-gray-200 dark:border-zinc-800" />,
    table: ({ children }) => (
      <div className="my-4 overflow-x-auto rounded-xl border border-gray-200 dark:border-zinc-800">
        <table className="w-full text-sm border-collapse">{children}</table>
      </div>
    ),
    thead: ({ children }) => <thead className="bg-gray-50 dark:bg-zinc-800/50">{children}</thead>,
    th: ({ children, style }) => (
      <th
        style={style}
        className="px-3 py-2 text-left font-semibold text-gray-900 dark:text-zinc-100 border-b border-gray-200 dark:border-zinc-800"
      >
        {children}
      </th>
    ),
    td: ({ children, style }) => (
      <td style={style} className="px-3 py-2 align-top border-b border-gray-100 dark:border-zinc-800/70">
        {children}
      </td>
    ),
    // Inline code only; fenced blocks are handled by `pre` below
    code: ({ children }) => (
      <code className="font-mono text-[0.875em] bg-gray-100 dark:bg-zinc-800 text-gray-800 dark:text-zinc-200 px-1.5 py-0.5 rounded-md">
        {children}
      </code>
    ),
    pre: ({ children }) => {
      const child = React.Children.toArray(children)[0] as
        | React.ReactElement<{ className?: string; children?: React.ReactNode }>
        | undefined;
      const lang = /language-([\w+#.-]+)/.exec(child?.props?.className || '')?.[1]?.toLowerCase() ?? '';
      const raw = String(child?.props?.children ?? '').replace(/\n$/, '');

      // A file Leo made (Excel, CSV, PDF, Word, PowerPoint): a card with Download
      if (isFileType(lang)) return <FileCard type={lang} text={raw} writing={writing} renderMarkdown={(md) => <MarkdownBody content={md} />} />;
      const artifact = findArtifactForBlock(artifacts, raw);
      if (artifact) return <ArtifactCard artifact={artifact} onOpen={onOpenArtifact} />;
      if (lang === DOCUMENT_LANG) return <DocumentBlock text={raw} />;
      return <CodeBlock lang={lang} code={raw} />;
    },
  };
}

// ---------- What models write, made renderable ----------

type MdNode = { type: string; value?: string; children?: MdNode[] };

/**
 * Models put <br> inside table cells for a second line (raw HTML isn't rendered here, so it showed
 * as the text "<br>"): it becomes a real line break. Other HTML stays as text.
 */
function remarkBreakTags() {
  const walk = (node: MdNode) => {
    if (!node.children) return;
    node.children = node.children.map((child) => {
      if (child.type === 'html' && /^<br\s*\/?>$/i.test(child.value?.trim() ?? '')) return { type: 'break' };
      walk(child);
      return child;
    });
  };
  return (tree: MdNode) => walk(tree);
}

const FENCE_OR_INLINE_CODE = /(```[\s\S]*?(?:```|$)|`[^`\n]*`)/;

/**
 * Maths the way ChatGPT, Gemini and Claude show it. Models write \( x \) and \[ x \]; those become
 * remark-math's $$ syntax ($$ x $$ already works). A single $ is left alone so prices ("$5 to $10")
 * stay text. Code, fenced or inline, is never touched.
 */
export function normalizeMath(markdown: string): string {
  if (!markdown.includes('\\(') && !markdown.includes('\\[')) return markdown;
  return markdown
    .split(FENCE_OR_INLINE_CODE)
    .map((part, i) =>
      i % 2 === 1
        ? part
        : part
            .replace(/\\\[([\s\S]+?)\\\]/g, (_, tex: string) => `\n$$\n${tex.trim()}\n$$\n`)
            .replace(/\\\(([\s\S]+?)\\\)/g, (_, tex: string) => `$$${tex.trim()}$$`),
    )
    .join('');
}

// "5 3 . | . 7 . | . . ." (digits or dots in at least three groups split by "|"), and "------+-------+------"
const GRID_ROW = /^\s*[\d.](?:[\d.\s]*\|){2,}[\d.\s]*[\d.]\s*$/;
const GRID_RULE = /^\s*[-=─━]+(?:\+[-=─━]+){2,}\s*$/;
const FENCE_LINE = /^\s*(```|~~~)/;

/**
 * A grid of numbers (a Sudoku) written as plain text: wrapped in a code block so its rows stay one
 * under another. As markdown, its lines ran together into one unreadable line (Dec 2026). Three or
 * more grid rows in a row count; code blocks and markdown tables are left alone.
 */
export function fenceTextGrids(markdown: string): string {
  if (!markdown.includes('|')) return markdown;
  const lines = markdown.split('\n');
  const out: string[] = [];
  let inFence = false;
  for (let i = 0; i < lines.length; i++) {
    if (FENCE_LINE.test(lines[i])) inFence = !inFence;
    if (inFence || !GRID_ROW.test(lines[i])) {
      out.push(lines[i]);
      continue;
    }
    let end = i;
    let rows = 0;
    while (end < lines.length && (GRID_ROW.test(lines[end]) || GRID_RULE.test(lines[end]))) {
      if (GRID_ROW.test(lines[end])) rows++;
      end++;
    }
    if (rows < 3) {
      out.push(...lines.slice(i, end));
    } else {
      out.push('```', ...lines.slice(i, end).map((l) => l.trim()), '```');
    }
    i = end - 1;
  }
  return out.join('\n');
}

type Plugins = NonNullable<React.ComponentProps<typeof ReactMarkdown>['remarkPlugins']>;
const REMARK_PLUGINS: Plugins = [remarkGfm, [remarkMath, { singleDollarTextMath: false }], remarkBreakTags];
// A formula with a typo shows as red text instead of breaking the whole reply
const REHYPE_PLUGINS: Plugins = [[rehypeKatex, { throwOnError: false, strict: 'ignore' }]];

const MarkdownBody: React.FC<MarkdownMessageProps> = ({ content, artifacts, onOpenArtifact, writing }) => (
  <div className="text-base text-gray-800 dark:text-zinc-200 wrap-break-word [&_.katex-display]:my-4 [&_.katex-display]:overflow-x-auto [&_.katex-display]:overflow-y-hidden">
    <ReactMarkdown
      remarkPlugins={REMARK_PLUGINS}
      rehypePlugins={REHYPE_PLUGINS}
      components={baseComponents(artifacts, onOpenArtifact, writing)}
    >
      {normalizeMath(fenceTextGrids(content))}
    </ReactMarkdown>
  </div>
);

export const MarkdownMessage: React.FC<MarkdownMessageProps> = (props) => <MarkdownBody {...props} />;
