'use client';

import React from 'react';
import ReactMarkdown, { type Components } from 'react-markdown';
import remarkGfm from 'remark-gfm';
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
      if (isFileType(lang)) return <FileCard type={lang} text={raw} renderMarkdown={(md) => <MarkdownBody content={md} />} />;
      const artifact = findArtifactForBlock(artifacts, raw);
      if (artifact) return <ArtifactCard artifact={artifact} onOpen={onOpenArtifact} />;
      if (lang === DOCUMENT_LANG) return <DocumentBlock text={raw} />;
      return <CodeBlock lang={lang} code={raw} />;
    },
  };
}

const MarkdownBody: React.FC<MarkdownMessageProps> = ({ content, artifacts, onOpenArtifact }) => (
  <div className="text-base text-gray-800 dark:text-zinc-200 wrap-break-word">
    <ReactMarkdown remarkPlugins={[remarkGfm]} components={baseComponents(artifacts, onOpenArtifact)}>
      {content}
    </ReactMarkdown>
  </div>
);

export const MarkdownMessage: React.FC<MarkdownMessageProps> = (props) => <MarkdownBody {...props} />;
