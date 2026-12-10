/**
 * Safe, non-destructive Markdown normalization, link sanitization,
 * and readable math-symbol conversion for Sage AI Teacher responses.
 * Shared across all AI providers (Gemini, OpenRouter, Safe Demo).
 */

const ALLOWED_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

/**
 * Validates Markdown or auto-detected link URLs and rejects dangerous schemes
 * such as javascript:, data:, vbscript:, or file:.
 */
export function sanitizeLinkUrl(rawUrl: string): string | null {
  if (typeof rawUrl !== 'string') return null;
  // Strip ASCII control characters and surrounding whitespace to defeat obfuscation
  let cleaned = '';
  for (let i = 0; i < rawUrl.length; i += 1) {
    const code = rawUrl.charCodeAt(i);
    if (code >= 0x20 && code !== 0x7f) {
      cleaned += rawUrl[i];
    }
  }
  cleaned = cleaned.trim();
  if (!cleaned) return null;

  // Trim unmatched trailing punctuation when auto-linking prose URLs
  if (/^www\./i.test(cleaned)) {
    cleaned = `https://${cleaned}`;
  }

  try {
    const parsed = new URL(cleaned);
    if (!ALLOWED_PROTOCOLS.has(parsed.protocol.toLowerCase())) {
      return null;
    }
    return parsed.href;
  } catch {
    return null;
  }
}

function normalizeProseOutsideInlineCode(line: string): string {
  // Preserve inline code spans (`...`) and math spans ($...$) untouched
  const parts = line.split(/(`[^`]*`|\$\$?[^$\n]+\$\$?)/g);
  return parts
    .map((part, idx) => {
      if (idx % 2 === 1) {
        // Inside inline code (`...`) or math ($...$): leave exact characters intact
        return part;
      }

      let out = part;

      // Clean escaped block prefixes left by models (e.g., \# Heading, \> Quote, \- Item)
      out = out.replace(/^(\s*)\\(#{1,6}\s+)/, '$1$2');
      out = out.replace(/^(\s*)\\(>\s?)/, '$1$2');
      out = out.replace(/^(\s*)\\([-*+]\s+)/, '$1$2');

      // Clean stacked heading prefixes like "### # Topic" or "## ## Topic"
      out = out.replace(/^(\s*#{1,6})\s+#{1,6}\s+/, '$1 ');

      // Turn standalone escaped separator lines (\*\*\* or \* \* \*) into clean <hr> syntax
      if (/^\s*(?:\\?\*\s*){3,}$/.test(out)) {
        return '---';
      }

      // Unescape accidentally escaped bold markers (\*\*text\*\*) outside code
      out = out.replace(/\\\*\\\*([^*\n]+?)\\\*\\\*/g, '**$1**');

      // Unescape accidentally escaped table pipes (\| col \|) on table-like lines
      if (out.includes('\\|') && /^\s*(?:\\?\|)/.test(out)) {
        out = out.replace(/\\\|/g, '|');
      }

      // Collapse excessive quadruple+ asterisks wrapped around words (****text**** -> **text**)
      out = out.replace(/\*{4,}([^*\n]+?)\*{4,}/g, '**$1**');

      // Strip accidental inner padding inside explicit ***...*** or **...** wrappers first
      out = out.replace(/\*\*\*\s*([^\n*]+?)\s*\*\*\*/g, (_, inner: string) => `***${inner.trim()}***`);
      out = out.replace(/\*\*\s*([^\n*]+?)\s*\*\*/g, (_, inner: string) => `**${inner.trim()}**`);

      // Remove standalone empty bold/italic artifacts like "** **" or "****"
      out = out.replace(/(^|\s)\*{2,4}(?=\s|$)/g, '$1');

      // Remove stray unclosed leading "**" inside short markdown headings (e.g. "### **Summary")
      const headingMatch = out.match(/^(\s*#{1,6}\s+)(.+)$/);
      if (headingMatch) {
        let headingBody = headingMatch[2].trim();
        const starPairs = (headingBody.match(/\*\*/g) || []).length;
        if (starPairs % 2 === 1 && headingBody.startsWith('**')) {
          headingBody = headingBody.slice(2).trim();
        } else if (starPairs % 2 === 1 && headingBody.endsWith('**')) {
          headingBody = headingBody.slice(0, -2).trim();
        }
        out = `${headingMatch[1]}${headingBody}`;
      }

      return out;
    })
    .join('');
}

function normalizeProseChunk(chunk: string): string {
  const normalizedLines = chunk
    .split('\n')
    .map((line) => normalizeProseOutsideInlineCode(line));
  return normalizedLines.join('\n').replace(/\n{3,}/g, '\n\n');
}

/**
 * Safely normalizes AI-generated Markdown while keeping fenced code blocks
 * untouched and closing trailing unclosed fences if truncated.
 */
export function normalizeAiMarkdown(raw: string): string {
  if (typeof raw !== 'string' || !raw) return '';
  let text = raw.replace(/\r\n?/g, '\n');

  // Unescape double-escaped backtick fences (e.g., \`\`\`c -> ```c) at start of lines
  text = text.replace(/^(\s*)\\`\\`\\`/gm, '$1```');

  const lines = text.split('\n');
  const output: string[] = [];
  let proseBuffer: string[] = [];
  let activeFence: { marker: '```' | '~~~'; minLen: number } | null = null;
  let codeBuffer: string[] = [];

  const flushProse = () => {
    if (proseBuffer.length === 0) return;
    output.push(normalizeProseChunk(proseBuffer.join('\n')));
    proseBuffer = [];
  };

  for (const line of lines) {
    if (!activeFence) {
      const openMatch = line.match(/^\s*(`{3,}|~{3,})(.*)$/);
      if (openMatch) {
        flushProse();
        const markerChar = openMatch[1][0] as '`' | '~';
        activeFence = {
          marker: markerChar === '~' ? '~~~' : '```',
          minLen: openMatch[1].length,
        };
        codeBuffer = [line];
        continue;
      }
      proseBuffer.push(line);
    } else {
      codeBuffer.push(line);
      const closeRe =
        activeFence.marker === '```'
          ? new RegExp(`^\\s*\`{${activeFence.minLen},}\\s*$`)
          : new RegExp(`^\\s*~{${activeFence.minLen},}\\s*$`);
      if (closeRe.test(line)) {
        output.push(codeBuffer.join('\n'));
        codeBuffer = [];
        activeFence = null;
      }
    }
  }

  if (activeFence && codeBuffer.length > 0) {
    // Gracefully close incomplete/truncated trailing code fences so prose doesn't leak
    output.push(`${codeBuffer.join('\n')}\n${activeFence.marker}`);
  } else {
    flushProse();
  }

  return output.join('\n').trim();
}

const LATEX_SYMBOLS: Array<[RegExp, string]> = [
  [/\\(?:rightarrow|to)\b/g, '→'],
  [/\\leftarrow\b/g, '←'],
  [/\\leftrightarrow\b/g, '↔'],
  [/\\(?:implies|Rightarrow)\b/g, '⇒'],
  [/\\iff\b/g, '⇔'],
  [/\\times\b/g, '×'],
  [/\\cdot\b/g, '·'],
  [/\\div\b/g, '÷'],
  [/\\pm\b/g, '±'],
  [/\\mp\b/g, '∓'],
  [/\\(?:leq|le)\b/g, '≤'],
  [/\\(?:geq|ge)\b/g, '≥'],
  [/\\(?:neq|ne)\b/g, '≠'],
  [/\\approx\b/g, '≈'],
  [/\\equiv\b/g, '≡'],
  [/\\infty\b/g, '∞'],
  [/\\sum\b/g, '∑'],
  [/\\prod\b/g, '∏'],
  [/\\int\b/g, '∫'],
  [/\\partial\b/g, '∂'],
  [/\\nabla\b/g, '∇'],
  [/\\forall\b/g, '∀'],
  [/\\exists\b/g, '∃'],
  [/\\in\b/g, '∈'],
  [/\\notin\b/g, '∉'],
  [/\\subseteq\b/g, '⊆'],
  [/\\subset\b/g, '⊂'],
  [/\\cup\b/g, '∪'],
  [/\\cap\b/g, '∩'],
  [/\\emptyset\b/g, '∅'],
  [/\\alpha\b/g, 'α'],
  [/\\beta\b/g, 'β'],
  [/\\gamma\b/g, 'γ'],
  [/\\delta\b/g, 'δ'],
  [/\\Delta\b/g, 'Δ'],
  [/\\epsilon\b/g, 'ε'],
  [/\\theta\b/g, 'θ'],
  [/\\Theta\b/g, 'Θ'],
  [/\\lambda\b/g, 'λ'],
  [/\\mu\b/g, 'μ'],
  [/\\pi\b/g, 'π'],
  [/\\sigma\b/g, 'σ'],
  [/\\Sigma\b/g, 'Σ'],
  [/\\phi\b/g, 'φ'],
  [/\\omega\b/g, 'ω'],
  [/\\Omega\b/g, 'Ω'],
  [/\\log\b/g, 'log'],
  [/\\ln\b/g, 'ln'],
  [/\\sin\b/g, 'sin'],
  [/\\cos\b/g, 'cos'],
  [/\\tan\b/g, 'tan'],
  [/\\lim\b/g, 'lim'],
];

/**
 * Converts common LaTeX math symbols & wrapper commands (\text, \frac, \sqrt)
 * into clean Unicode mathematical notation for safe React rendering.
 */
export function normalizeMathText(expr: string): string {
  let out = String(expr || '').trim();
  // Unwrap \text{...}, \mathrm{...}, \mathbf{...}, \operatorname{...}
  out = out.replace(/\\(?:text|mathrm|mathbf|mathit|operatorname)\{([^{}]*)\}/g, '$1');
  // Replace \frac{a}{b} (handles nested single braces cleanly)
  for (let pass = 0; pass < 3; pass += 1) {
    out = out.replace(/\\frac\{([^{}]+)\}\{([^{}]+)\}/g, '($1)/($2)');
    out = out.replace(/\\sqrt\{([^{}]+)\}/g, '√($1)');
  }
  out = out.replace(/\\left\s*([([{|])/g, '$1');
  out = out.replace(/\\right\s*([)\]}|])/g, '$1');
  out = out.replace(/\\[,;!]/g, ' ');
  for (const [pattern, replacement] of LATEX_SYMBOLS) {
    out = out.replace(pattern, replacement);
  }
  return out.replace(/\s{2,}/g, ' ').trim();
}
