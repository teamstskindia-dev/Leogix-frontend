'use client';

import React, { useMemo, useState } from 'react';
import { Code2, Eye, FileText, Maximize2, Minimize2, X, Download } from 'lucide-react';
import { CodeArtifact } from '@/types'; 
import { CopyButton } from './CopyButton';
import { MarkdownMessage } from './MarkdownMessage';
import { highlightCode } from '@/utils/highlight';
import { markdownToPlainText, splitDocumentTitle } from '@/utils/artifacts';

/**
 * Leo's HTML page, running. Sandboxed (scripts run, but without access to this site's cookies,
 * storage or page) in /artifact-preview, which has a policy of its own: an srcdoc frame would
 * inherit this page's strict Content-Security-Policy and the page's scripts and CDN styles would
 * not load. The HTML is sent once the frame says it is ready; a new page remounts the frame.
 */
const HtmlPreview: React.FC<{ title: string; html: string }> = ({ title, html }) => {
  const frameRef = React.useRef<HTMLIFrameElement>(null);
  React.useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      const frame = frameRef.current?.contentWindow;
      if (!frame || event.source !== frame || event.data?.type !== 'leo-preview-ready') return;
      // The sandboxed frame's origin is opaque ("null"), so it can't be named here
      frame.postMessage({ type: 'leo-preview', html }, '*');
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [html]);
  return (
    <iframe
      ref={frameRef}
      title={title}
      src="/artifact-preview"
      sandbox="allow-scripts allow-forms allow-modals"
      className="w-full h-full bg-white border-0"
    />
  );
};

interface ArtifactPanelProps {
  artifact: CodeArtifact | null;
  allArtifacts?: CodeArtifact[];
  onSelectArtifact?: (art: CodeArtifact) => void;
  onClose: () => void;
}

const iconButton =
  'p-1.5 rounded-lg text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800 transition-colors';

export const ArtifactPanel: React.FC<ArtifactPanelProps> = ({
  artifact,
  allArtifacts = [],
  onSelectArtifact,
  onClose,
}) => {
  const [isExpanded, setIsExpanded] = useState(false);

  if (!artifact) {
    return (
      <div className="relative h-full flex flex-col items-center justify-center bg-white dark:bg-[#18181b] text-gray-500 dark:text-zinc-400 p-8">
        <button
          onClick={onClose}
          title="Close"
          aria-label="Close canvas"
          className={`absolute top-3 right-3 ${iconButton}`}
        >
          <X className="w-4 h-4" />
        </button>
        <div className="w-12 h-12 rounded-2xl bg-gray-100 dark:bg-zinc-800 flex items-center justify-center text-gray-400 dark:text-zinc-500 mb-3">
          <Code2 className="w-6 h-6" />
        </div>
        <div className="text-sm font-semibold text-gray-900 dark:text-zinc-100">Nothing open yet</div>
        <p className="text-xs text-center mt-1 max-w-xs">
          Long code and documents from your chat will open here.
        </p>
      </div>
    );
  }

  return (
    <div
      className={`h-full flex flex-col bg-white dark:bg-[#141417] overflow-hidden ${
        isExpanded ? 'fixed inset-0 z-40 shadow-2xl' : 'w-full'
      }`}
    >
      {/* Switcher when this chat produced several canvas items */}
      {allArtifacts.length > 1 && (
        <div className="flex items-center gap-1 px-3 py-2 border-b border-gray-200 dark:border-zinc-800 overflow-x-auto shrink-0">
          {allArtifacts.map((art) => (
            <button
              key={art.id}
              onClick={() => onSelectArtifact?.(art)}
              className={`shrink-0 px-2.5 py-1 rounded-lg text-xs transition-colors max-w-[180px] truncate ${
                art.id === artifact.id
                  ? 'bg-gray-100 dark:bg-zinc-800 text-gray-900 dark:text-zinc-100 font-medium'
                  : 'text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-200'
              }`}
            >
              {art.title}
            </button>
          ))}
        </div>
      )}

      <ArtifactView
        key={artifact.id}
        artifact={artifact}
        isExpanded={isExpanded}
        onToggleExpand={() => setIsExpanded(!isExpanded)}
        onClose={onClose}
      />
    </div>
  );
};

const ArtifactView: React.FC<{
  artifact: CodeArtifact;
  isExpanded: boolean;
  onToggleExpand: () => void;
  onClose: () => void;
}> = ({ artifact, isExpanded, onToggleExpand, onClose }) => {
  const isDocument = artifact.kind === 'document';
  const isHtml = artifact.language === 'html';
  const hasPreview = isDocument || isHtml;
  const [tab, setTab] = useState<'preview' | 'code'>(hasPreview ? 'preview' : 'code');

  const docBody = isDocument ? splitDocumentTitle(artifact.code).body : '';
  const copyText = isDocument ? markdownToPlainText(docBody) : artifact.code;
  const highlighted = useMemo(
    () => (isDocument ? '' : highlightCode(artifact.code, artifact.language)),
    [artifact.code, artifact.language, isDocument],
  );

  const handleDownload = () => {
    const blob = new Blob([isDocument ? docBody : artifact.code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = artifact.filename;
    a.click();
    URL.revokeObjectURL(url);
  };

  const Icon = isDocument ? FileText : Code2;

  return (
    <>
      <div className="h-14 px-4 flex items-center justify-between gap-3 border-b border-gray-200 dark:border-zinc-800 shrink-0">
        <div className="flex items-center gap-2.5 min-w-0">
          <Icon className="w-4 h-4 text-orange-600 dark:text-orange-400 shrink-0" />
          <div className="min-w-0">
            <div className="text-sm font-medium text-gray-900 dark:text-zinc-100 truncate">{artifact.title}</div>
            <div className="text-[11px] text-gray-500 dark:text-zinc-400 truncate">
              {isDocument ? 'Document' : `${artifact.filename} · ${artifact.code.split('\n').length} lines`}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          {hasPreview && (
            <div className="flex items-center bg-gray-100 dark:bg-zinc-800/80 p-0.5 rounded-lg mr-1">
              {(['preview', 'code'] as const).map((t) => (
                <button
                  key={t}
                  onClick={() => setTab(t)}
                  className={`flex items-center gap-1 px-2 py-1 rounded-md text-xs font-medium transition-colors ${
                    tab === t
                      ? 'bg-white dark:bg-zinc-700 text-gray-900 dark:text-zinc-100 shadow-xs'
                      : 'text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-200'
                  }`}
                >
                  {t === 'preview' ? <Eye className="w-3.5 h-3.5" /> : <Code2 className="w-3.5 h-3.5" />}
                  {t === 'preview' ? 'Preview' : isDocument ? 'Markdown' : 'Code'}
                </button>
              ))}
            </div>
          )}
          <CopyButton text={copyText} />
          <button onClick={handleDownload} title="Download" aria-label="Download" className={iconButton}>
            <Download className="w-4 h-4" />
          </button>
          <button
            onClick={onToggleExpand}
            title={isExpanded ? 'Exit full screen' : 'Full screen'}
            aria-label={isExpanded ? 'Exit full screen' : 'Full screen'}
            className={`hidden sm:block ${iconButton}`}
          >
            {isExpanded ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
          </button>
          <button onClick={onClose} title="Close" aria-label="Close canvas" className={iconButton}>
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="flex-1 overflow-auto">
        {isDocument && tab === 'preview' && (
          <div className="max-w-2xl mx-auto px-8 py-8">
            <h1 className="text-2xl font-semibold tracking-tight text-gray-900 dark:text-zinc-100 mb-5">
              {artifact.title}
            </h1>
            <MarkdownMessage content={docBody} />
          </div>
        )}

        {isHtml && tab === 'preview' && (
          <HtmlPreview key={artifact.code} title={artifact.title} html={artifact.code} />
        )}

        {tab === 'code' && (
          <pre className="p-4 text-[13px] leading-6 font-mono select-text">
            <code
              className="hljs block text-gray-800 dark:text-zinc-200 whitespace-pre"
              dangerouslySetInnerHTML={{
                __html: isDocument ? highlightCode(artifact.code, 'markdown') : highlighted,
              }}
            />
          </pre>
        )}
      </div>
    </>
  );
};
