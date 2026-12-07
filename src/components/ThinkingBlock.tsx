'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ChevronRight } from 'lucide-react';

interface ThinkingBlockProps {
  reasoning?: string;
  isThinking: boolean; // still thinking: no answer text yet
  thinkingMs?: number;
  // What Leo is working on, shown instead of "Thinking" ("Solving your Sudoku")
  label?: string;
}

function formatDuration(ms?: number) {
  if (!ms) return 'a moment';
  const s = Math.max(1, Math.round(ms / 1000));
  return s < 60 ? `${s}s` : `${Math.floor(s / 60)}m ${s % 60}s`;
}

// Claude / ChatGPT style: a shimmering "Thinking" label while the model reasons, which
// collapses into "Thought for Xs" once the answer starts. Click to read the full thinking.
export const ThinkingBlock: React.FC<ThinkingBlockProps> = ({ reasoning, isThinking, thinkingMs, label }) => {
  const [expanded, setExpanded] = useState(false);
  const bodyRef = useRef<HTMLDivElement>(null);
  const hasText = !!reasoning?.trim();

  // Keep the newest thinking in view while it streams
  useEffect(() => {
    if (expanded && isThinking && bodyRef.current) {
      bodyRef.current.scrollTop = bodyRef.current.scrollHeight;
    }
  }, [reasoning, expanded, isThinking]);

  return (
    <div className="mb-2">
      <button
        type="button"
        onClick={() => hasText && setExpanded(!expanded)}
        className={`group flex items-center gap-1.5 text-sm ${hasText ? 'cursor-pointer' : 'cursor-default'} text-gray-500 dark:text-zinc-400 hover:text-gray-800 dark:hover:text-zinc-200 transition-colors`}
        aria-expanded={expanded}
      >
        {isThinking ? (
          <span className="thinking-shimmer font-medium">{label || 'Thinking'}</span>
        ) : (
          <span className="font-medium">Thought for {formatDuration(thinkingMs)}</span>
        )}
        {hasText && (
          <ChevronRight className={`w-3.5 h-3.5 transition-transform ${expanded ? 'rotate-90' : ''}`} />
        )}
      </button>

      {expanded && hasText && (
        <div
          ref={bodyRef}
          className="mt-2 max-h-72 overflow-y-auto border-l-2 border-gray-200 dark:border-zinc-700 pl-3 text-[13px] leading-6 text-gray-500 dark:text-zinc-400 whitespace-pre-wrap"
        >
          {reasoning}
        </div>
      )}
    </div>
  );
};
