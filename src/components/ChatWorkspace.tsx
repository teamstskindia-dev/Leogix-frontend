'use client';

import React, { useState, useRef, useEffect } from 'react';
import {
  Copy,
  Check,
  RotateCcw,
  Code2,
  Square,
  ArrowUp,
  Terminal,
  Layers,
  Lightbulb,
  Mic,
} from 'lucide-react';
import { ChatMessage, CodeArtifact } from '@/types';
import { ArtifactPanel } from './ArtifactPanel';
import { MarkdownMessage } from './MarkdownMessage';
import { ThinkingBlock } from './ThinkingBlock';
import type { Usage } from '@/hooks/useUsage';
import { useTypewriter } from '@/hooks/useTypewriter';
import { useSpeechToText } from '@/hooks/useSpeechToText';

/** Assistant reply; one received in this session types itself out as it streams in. */
const AssistantText: React.FC<{
  message: ChatMessage;
  onOpenArtifact: (art: CodeArtifact) => void;
}> = ({ message, onOpenArtifact }) => {
  const { text } = useTypewriter(message.id, message.content, !!message.animate);
  return <MarkdownMessage content={text} artifacts={message.artifacts} onOpenArtifact={onOpenArtifact} />;
};

interface ChatWorkspaceProps {
  messages: ChatMessage[];
  onSendMessage: (content: string) => void;
  onRegenerate?: () => void;
  onStop?: () => void;
  usage?: Usage | null;
  onLogin?: () => void;
  onUpgrade?: () => void;
  activeArtifact: CodeArtifact | null;
  onSelectArtifact: (art: CodeArtifact) => void;
  isArtifactPanelOpen: boolean;
  onToggleArtifactPanel: () => void;
  isLoading?: boolean;
  // Opening a saved chat: show a skeleton instead of the empty "new chat" screen
  isConversationLoading?: boolean;
}

export const ChatWorkspace: React.FC<ChatWorkspaceProps> = ({
  messages,
  onSendMessage,
  onRegenerate,
  onStop,
  usage,
  onLogin,
  onUpgrade,
  activeArtifact,
  onSelectArtifact,
  isArtifactPanelOpen,
  onToggleArtifactPanel,
  isLoading = false,
  isConversationLoading = false,
}) => {
  const [inputText, setInputText] = useState('');
  const [copiedMsgId, setCopiedMsgId] = useState<string | null>(null);

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const scrollerRef = useRef<HTMLDivElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  // Whether the user is reading the latest message (then new text keeps it in view)
  const pinnedToBottomRef = useRef(true);

  // Voice typing: what was already in the box stays, spoken words are appended live
  const voiceBaseRef = useRef('');
  // Off once the message is sent, so words the browser settles late don't refill the box
  const acceptVoiceRef = useRef(false);
  const voice = useSpeechToText((finalText, interimText) => {
    if (acceptVoiceRef.current) setInputText(voiceBaseRef.current + finalText + interimText);
  });
  const toggleVoice = () => {
    if (voice.isListening) {
      voice.stop();
      return;
    }
    voiceBaseRef.current = inputText.trim() ? `${inputText.trimEnd()} ` : '';
    acceptVoiceRef.current = true;
    voice.start();
  };
  const hasMessages = messages.length > 0;

  // Auto-scroll when a new message is added
  useEffect(() => {
    pinnedToBottomRef.current = true;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length]);

  // While a reply types itself out, follow it, unless the user scrolled up to read
  useEffect(() => {
    const content = contentRef.current;
    if (!content || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(() => {
      const scroller = scrollerRef.current;
      if (scroller && pinnedToBottomRef.current) scroller.scrollTop = scroller.scrollHeight;
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, [hasMessages]);

  // Grow the box with its text (also when voice typing fills it)
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, 180)}px`;
  }, [inputText]);

  // New chat: ready to type right away (not on phones, where it would pop up the keyboard)
  useEffect(() => {
    if (messages.length === 0 && window.matchMedia?.('(pointer: fine)').matches) textareaRef.current?.focus();
  }, [messages.length]);

  const handleSubmit = (e?: React.FormEvent) => {
    e?.preventDefault();
    if (!inputText.trim() || isLoading) return;
    acceptVoiceRef.current = false;
    if (voice.isListening) voice.stop();
    onSendMessage(inputText);
    setInputText('');
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  const handleCopyMessage = (id: string, text: string) => {
    if (typeof window !== 'undefined' && navigator.clipboard) {
      navigator.clipboard.writeText(text);
    }
    setCopiedMsgId(id);
    setTimeout(() => setCopiedMsgId(null), 2000);
  };

  const promptSuggestions = [
    {
      title: 'Architect a Rate Limiter',
      description: 'Distributed token bucket algorithm in TypeScript with Redis',
      prompt: 'Write an enterprise distributed rate limiter in TypeScript using a token bucket algorithm.',
      icon: Code2,
    },
    {
      title: 'Explain Deep Reasoning',
      description: 'Compare chain-of-thought vs tree-of-thought methods',
      prompt: 'Explain the difference between chain-of-thought and tree-of-thought reasoning in modern LLMs.',
      icon: Lightbulb,
    },
    {
      title: 'Debug React 19 Hydration',
      description: 'Resolve client-side mismatch in Next.js Server Components',
      prompt: 'How do you fix hydration mismatch errors in Next.js when using client-side theme toggling?',
      icon: Terminal,
    },
    {
      title: 'Design API Schema',
      description: 'PostgreSQL schema for real-time collaborative workspace',
      prompt: 'Design a clean SQL schema for real-time collaboration with sessions, users, and artifacts.',
      icon: Layers,
    },
  ];

  return (
    <div className="flex-1 flex h-full overflow-hidden bg-white dark:bg-[#18181b] transition-colors">
      {/* Left Column: Chat Conversation Stream & Docked Input Bar */}
      <div
        className={`flex-1 flex flex-col h-full overflow-hidden transition-all duration-200 ${
          isArtifactPanelOpen ? 'w-full lg:w-3/5 xl:w-7/12' : 'w-full'
        }`}
      >
        {/* Messages Stream OR Welcome Screen */}
        <div
          ref={scrollerRef}
          onScroll={(e) => {
            const el = e.currentTarget;
            pinnedToBottomRef.current = el.scrollHeight - el.scrollTop - el.clientHeight < 120;
          }}
          className="flex-1 overflow-y-auto px-3 sm:px-4 md:px-8 py-4 sm:py-6"
        >
          {messages.length === 0 && isConversationLoading ? (
            <div className="max-w-3xl mx-auto space-y-8 py-4 animate-pulse" aria-busy="true" aria-label="Loading conversation">
              <div className="flex justify-end">
                <div className="h-10 w-2/5 rounded-3xl bg-gray-100 dark:bg-zinc-800" />
              </div>
              <div className="flex gap-3.5">
                <div className="w-7 h-7 rounded-xl bg-gray-100 dark:bg-zinc-800 shrink-0" />
                <div className="flex-1 space-y-2.5">
                  <div className="h-3.5 w-11/12 rounded bg-gray-100 dark:bg-zinc-800" />
                  <div className="h-3.5 w-4/5 rounded bg-gray-100 dark:bg-zinc-800" />
                  <div className="h-3.5 w-3/5 rounded bg-gray-100 dark:bg-zinc-800" />
                </div>
              </div>
            </div>
          ) : messages.length === 0 ? (
            /* Clean, Welcoming ChatGPT / Claude Hero Screen */
            <div className="min-h-full max-w-2xl mx-auto flex flex-col justify-center items-center text-center px-4 py-8 animate-in fade-in duration-300">
              <div className="w-14 h-14 rounded-2xl bg-white dark:bg-zinc-800 border border-zinc-200/80 dark:border-zinc-700/80 p-2.5 flex items-center justify-center mb-4 shadow-xs">
                <img src="/logo-chart-transparent.png" alt="Ask Leo" className="w-full h-full object-contain" />
              </div>
              <h1 className="text-2xl sm:text-3xl font-semibold tracking-tight text-gray-900 dark:text-zinc-50 mb-2">
                What can Leo help you with today?
              </h1>
              <p className="text-sm text-gray-500 dark:text-zinc-400 max-w-md mb-8">
                Ask code questions, draft architectures, or explore ideas.
              </p>

              {/* Suggestion Starter Cards */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 w-full text-left">
                {promptSuggestions.map((item, idx) => {
                  const Icon = item.icon;
                  return (
                    <button
                      key={idx}
                      onClick={() => {
                        setInputText(item.prompt);
                        if (textareaRef.current) {
                          textareaRef.current.focus();
                        }
                      }}
                      className="p-3.5 rounded-2xl border border-gray-200/80 dark:border-zinc-800 bg-gray-50/60 dark:bg-zinc-900/40 hover:bg-gray-100/80 dark:hover:bg-zinc-800/60 hover:border-gray-300 dark:hover:border-zinc-700 transition-all text-left group shadow-xs"
                    >
                      <div className="flex items-center gap-2 mb-1">
                        <Icon className="w-4 h-4 text-orange-600 dark:text-orange-400 group-hover:scale-110 transition-transform" />
                        <span className="text-xs font-semibold text-gray-900 dark:text-zinc-100">
                          {item.title}
                        </span>
                      </div>
                      <p className="text-[11px] text-gray-500 dark:text-zinc-400 line-clamp-2">
                        {item.description}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Active Conversation Messages */
            <div ref={contentRef} className="max-w-3xl mx-auto space-y-6">
              {messages.map((message, index) => {
                const isUser = message.role === 'user';
                // Placeholder reply with nothing yet: the "Thinking" indicator below covers it
                if (!isUser && !message.content && !message.reasoning) return null;
                const isStreamingThis = isLoading && index === messages.length - 1;
                return (
                  <div
                    key={message.id}
                    className={`flex gap-3.5 ${isUser ? 'justify-end' : 'justify-start'}`}
                  >
                    {/* Assistant Icon */}
                    {!isUser && (
                      <div className="w-7 h-7 rounded-xl bg-white dark:bg-zinc-800 border border-gray-200/80 dark:border-zinc-700/80 p-1 flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                        <img src="/logo-chart-transparent.png" alt="Ask Leo" className="w-full h-full object-contain" />
                      </div>
                    )}

                    {/* Message Bubble & Content */}
                    <div
                      className={`flex flex-col ${
                        isUser ? 'items-end max-w-[85%] sm:max-w-[75%]' : 'items-start flex-1 min-w-0'
                      }`}
                    >
                      <div
                        className={
                          isUser
                            ? 'bg-[#f4f4f4] dark:bg-[#2f2f2f] text-gray-900 dark:text-[#ececec] px-5 py-3 rounded-3xl text-base leading-7 shadow-xs'
                            : 'text-gray-900 dark:text-[#ececec] w-full py-1 text-base leading-7'
                        }
                      >
                        {isUser ? (
                          <div className="whitespace-pre-wrap">{message.content}</div>
                        ) : (
                          <>
                          {message.reasoning && (
                            <ThinkingBlock
                              reasoning={message.reasoning}
                              isThinking={isStreamingThis && !message.content}
                              thinkingMs={message.thinkingMs}
                            />
                          )}
                          <AssistantText
                            message={message}
                            onOpenArtifact={(art) => {
                              onSelectArtifact(art);
                              if (!isArtifactPanelOpen) onToggleArtifactPanel();
                            }}
                          />
                          </>
                        )}

                      </div>

                      {/* Micro actions under assistant response (once the answer is done) */}
                      {!isUser && message.content && !isStreamingThis && (
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-2 text-xs text-gray-400 dark:text-zinc-500">
                          <button
                            onClick={() => handleCopyMessage(message.id, message.content)}
                            className="flex items-center gap-1 hover:text-gray-900 dark:hover:text-zinc-100 transition-colors p-1 rounded-md"
                            title="Copy response"
                          >
                            {copiedMsgId === message.id ? (
                              <Check className="w-3.5 h-3.5 text-orange-500" />
                            ) : (
                              <Copy className="w-3.5 h-3.5" />
                            )}
                            <span className={`text-[11px] ${copiedMsgId === message.id ? 'text-orange-600 dark:text-orange-400 font-medium' : ''}`}>
                              {copiedMsgId === message.id ? 'Copied' : 'Copy'}
                            </span>
                          </button>

                          {/* Regenerate only makes sense for the latest answer */}
                          {onRegenerate && index === messages.length - 1 && (
                            <>
                              <span>·</span>
                              <button
                                onClick={onRegenerate}
                                disabled={isLoading}
                                className="flex items-center gap-1 hover:text-gray-900 dark:hover:text-zinc-100 transition-colors p-1 rounded-md disabled:opacity-40"
                                title="Regenerate response"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                                <span className="text-[11px]">Regenerate</span>
                              </button>
                            </>
                          )}

                          <span>·</span>

                          <span className="text-[11px] text-gray-400 dark:text-zinc-500">
                            {message.timestamp}
                          </span>
                        </div>
                      )}

                      {/* Routing notice, e.g. the plan's budget limited which model could answer */}
                      {!isUser && message.notice && (
                        <div className="mt-1.5 text-[11px] text-amber-700 dark:text-amber-400 bg-amber-500/10 border border-amber-500/20 rounded-lg px-2.5 py-1.5">
                          {message.notice}
                        </div>
                      )}

                      {/* User message timestamp */}
                      {isUser && (
                        <div className="text-[10px] text-gray-400 dark:text-zinc-500 mt-1 mr-1">
                          {message.timestamp}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })}

              {/* Waiting for the first token: a quiet typing indicator. The "Thinking" label only
                  appears when the model actually thinks (complex requests), like Claude. */}
              {isLoading &&
                messages[messages.length - 1]?.role === 'assistant' &&
                !messages[messages.length - 1]?.content &&
                !messages[messages.length - 1]?.reasoning && (
                  <div className="flex gap-3.5 justify-start animate-in fade-in duration-200">
                    <div className="w-7 h-7 rounded-xl bg-white dark:bg-zinc-800 border border-gray-200/80 dark:border-zinc-700/80 p-1 flex items-center justify-center shrink-0 mt-0.5 shadow-xs">
                      <img src="/logo-chart-transparent.png" alt="Ask Leo" className="w-full h-full object-contain" />
                    </div>
                    <div className="flex items-center gap-1 h-7" role="status" aria-label="Leo is responding">
                      <span className="typing-dot" />
                      <span className="typing-dot" style={{ animationDelay: '150ms' }} />
                      <span className="typing-dot" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                )}

              <div ref={messagesEndRef} />
            </div>
          )}
        </div>

        {/* Clean, Floating ChatGPT & Claude style Prompt Input Bar */}
        <div className="px-3 sm:px-4 md:px-8 pb-[max(1rem,env(safe-area-inset-bottom))] pt-1 bg-white/80 dark:bg-[#18181b]/80 backdrop-blur-md shrink-0">
          <div className="max-w-3xl mx-auto">
            {/* Input Container (Claude / ChatGPT style rounded pill container) */}
            <div className="relative rounded-2xl bg-white dark:bg-[#202024] border border-gray-200 dark:border-zinc-700/80 shadow-md shadow-gray-200/50 dark:shadow-black/20 focus-within:border-orange-500 dark:focus-within:border-orange-500 focus-within:ring-2 focus-within:ring-orange-500/20 transition-all">
              <textarea
                ref={textareaRef}
                value={inputText}
                onChange={(e) => {
                  setInputText(e.target.value);
                  e.target.style.height = 'auto';
                  e.target.style.height = `${Math.min(e.target.scrollHeight, 180)}px`;
                }}
                onKeyDown={handleKeyDown}
                placeholder="Ask Leo anything…"
                rows={1}
                className="w-full bg-transparent px-4 pt-3.5 pb-2 text-base text-gray-900 dark:text-zinc-100 placeholder-gray-500 dark:placeholder-zinc-400 focus:outline-hidden resize-none min-h-12"
              />

              {/* Bottom Tools inside Input Box */}
              <div className="flex items-center justify-between px-3 pb-2.5 pt-1">
                {/* Voice typing (only where the browser supports it: Chrome, Edge, Safari) */}
                {voice.isSupported ? (
                  <button
                    type="button"
                    onClick={toggleVoice}
                    title={voice.isListening ? 'Stop voice typing' : 'Voice typing'}
                    aria-label={voice.isListening ? 'Stop voice typing' : 'Voice typing'}
                    aria-pressed={voice.isListening}
                    className={`h-8 rounded-full flex items-center justify-center gap-1.5 transition-all active:scale-95 ${
                      voice.isListening
                        ? 'px-3 bg-rose-500 text-white shadow-xs'
                        : 'w-8 text-gray-500 dark:text-zinc-400 hover:text-gray-900 dark:hover:text-zinc-100 hover:bg-gray-100 dark:hover:bg-zinc-800'
                    }`}
                  >
                    {voice.isListening && <span className="w-2 h-2 rounded-full bg-white animate-pulse" />}
                    <Mic className="w-4 h-4" />
                    {voice.isListening && <span className="text-xs font-medium">Listening…</span>}
                  </button>
                ) : (
                  <div />
                )}

                {/* Send / Stop Button */}
                {isLoading && onStop ? (
                  <button
                    type="button"
                    onClick={onStop}
                    className="w-8 h-8 rounded-full flex items-center justify-center bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 hover:opacity-90 active:scale-95 transition-all shadow-xs"
                    title="Stop generating"
                    aria-label="Stop generating"
                  >
                    <Square className="w-3 h-3 fill-current" />
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleSubmit()}
                    disabled={!inputText.trim() || isLoading}
                    className={`w-8 h-8 rounded-full flex items-center justify-center transition-all active:scale-95 ${
                      inputText.trim() && !isLoading
                        ? 'bg-zinc-900 dark:bg-white text-white dark:text-zinc-900 hover:opacity-90 cursor-pointer shadow-xs'
                        : 'bg-gray-100 dark:bg-zinc-800 text-gray-400 dark:text-zinc-600 cursor-not-allowed opacity-50'
                    }`}
                    title="Send message"
                    aria-label="Send message"
                  >
                    <ArrowUp className="w-4 h-4 stroke-[2.5]" />
                  </button>
                )}
              </div>
            </div>

            {/* Footer: voice error, remaining messages when running low, otherwise the disclaimer */}
            {voice.error ? (
              <div className="text-center mt-2 text-[11px] text-rose-600 dark:text-rose-400" role="alert">
                {voice.error}{' '}
                <button onClick={voice.clearError} className="underline font-medium">
                  Dismiss
                </button>
              </div>
            ) : usage?.daily.remaining !== null && usage?.daily.remaining !== undefined && usage.daily.remaining <= 3 ? (
              <div className="text-center mt-2 text-[11px] text-amber-700 dark:text-amber-400">
                {usage.daily.remaining === 0
                  ? "You've reached today's message limit."
                  : `${usage.daily.remaining} message${usage.daily.remaining === 1 ? '' : 's'} left today.`}{' '}
                {usage.tier === 'guest' && onLogin && (
                  <button onClick={onLogin} className="underline font-medium">
                    Log in for more
                  </button>
                )}
                {usage.tier === 'free' && onUpgrade && (
                  <button onClick={onUpgrade} className="underline font-medium">
                    Upgrade for more
                  </button>
                )}
              </div>
            ) : (
              <div className="text-center mt-2 text-[11px] text-gray-400 dark:text-zinc-500">
                Ask Leo can make mistakes. Verify important information.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Right Column: Code Canvas / Artifact Inspector */}
      {isArtifactPanelOpen && (
        <div className="fixed inset-0 z-40 bg-white dark:bg-[#141417] lg:static lg:z-auto lg:block lg:w-2/5 xl:w-5/12 h-dvh lg:h-full lg:border-l border-gray-200/80 dark:border-zinc-800/80 animate-in fade-in slide-in-from-right duration-200">
          <ArtifactPanel
            artifact={activeArtifact}
            allArtifacts={messages.flatMap((m) => m.artifacts || [])}
            onSelectArtifact={onSelectArtifact}
            onClose={onToggleArtifactPanel}
          />
        </div>
      )}
    </div>
  );
};

