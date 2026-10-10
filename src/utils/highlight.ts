import hljs from 'highlight.js/lib/common';

const ALIASES: Record<string, string> = {
  sh: 'bash', shell: 'bash', zsh: 'bash', console: 'bash',
  ts: 'typescript', tsx: 'typescript', js: 'javascript', jsx: 'javascript',
  py: 'python', yml: 'yaml', md: 'markdown', html: 'xml', cs: 'csharp',
};

function escapeHtml(text: string) {
  return text.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
}

// Returns HTML with hljs token spans. highlight.js escapes the source, so the output is safe
// to inject; unknown languages are escaped as plain text.
export function highlightCode(code: string, lang: string): string {
  const language = ALIASES[lang] || lang;
  if (language && hljs.getLanguage(language)) {
    try {
      return hljs.highlight(code, { language, ignoreIllegals: true }).value;
    } catch {
      // fall through to plain text
    }
  }
  return escapeHtml(code);
}
