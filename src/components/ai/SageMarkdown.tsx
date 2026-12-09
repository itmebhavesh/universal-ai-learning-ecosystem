import type { ReactNode } from 'react';

interface SageMarkdownProps {
  content: string;
}

const CITATION_INNER_REGEX =
  /^[^[\]]+\.(?:pdf|txt|md|c|cpp|h|py|js|ts)(?:,\s*p\.?\s*\d+(?:[-,]\s*\d+)*)?$/i;

function isClosingEmphasis(text: string, idx: number, marker: '*' | '_'): boolean {
  if (idx <= 0 || text[idx] !== marker) return false;
  if (text[idx - 1] === '\\') return false;
  if (text[idx - 1] === ' ' || text[idx - 1] === '\t') return false;
  if (marker === '*' && (text[idx + 1] === '*' || text[idx - 1] === '*')) {
    return false;
  }
  return true;
}

function findMatchingBoldClose(text: string, startAfterOpen: number): {
  endIdx: number;
  markerLen: number;
} | null {
  let i = startAfterOpen;
  while (i < text.length) {
    if (text[i] === '`') {
      const closeTick = text.indexOf('`', i + 1);
      if (closeTick !== -1) {
        i = closeTick + 1;
        continue;
      }
    }
    if (text.startsWith('\\*\\*', i) && i > startAfterOpen) {
      return { endIdx: i, markerLen: 4 };
    }
    if (text.startsWith('**', i) && text[i - 1] !== '\\' && i > startAfterOpen) {
      return { endIdx: i, markerLen: 2 };
    }
    i += 1;
  }
  return null;
}

function findMatchingItalicClose(text: string, startAfterOpen: number): number {
  let i = startAfterOpen;
  while (i < text.length) {
    if (text[i] === '`') {
      const closeTick = text.indexOf('`', i + 1);
      if (closeTick !== -1) {
        i = closeTick + 1;
        continue;
      }
    }
    if (isClosingEmphasis(text, i, '*')) {
      return i;
    }
    i += 1;
  }
  return -1;
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  let buffer = '';
  let i = 0;
  let tokenCounter = 0;

  const flushBuffer = () => {
    if (!buffer) return;
    nodes.push(buffer);
    buffer = '';
  };

  while (i < text.length) {
    // 1. Inline code span (`...`)
    if (text[i] === '`') {
      const closeIdx = text.indexOf('`', i + 1);
      if (closeIdx !== -1 && closeIdx > i + 1) {
        flushBuffer();
        nodes.push(
          <code
            key={`${keyPrefix}-code-${tokenCounter++}`}
            className="ait-inline-code"
          >
            {text.slice(i + 1, closeIdx)}
          </code>
        );
        i = closeIdx + 1;
        continue;
      }
    }

    // 2. Escaped bold (\*\*...\*\*) or normal bold (**...**)
    const escapedBold = text.startsWith('\\*\\*', i);
    const normalBold = !escapedBold && text.startsWith('**', i);
    if (escapedBold || normalBold) {
      const openLen = escapedBold ? 4 : 2;
      const close = findMatchingBoldClose(text, i + openLen);
      if (close) {
        flushBuffer();
        const inner = text.slice(i + openLen, close.endIdx);
        nodes.push(
          <strong key={`${keyPrefix}-b-${tokenCounter++}`}>
            {renderInline(inner, `${keyPrefix}-bi-${tokenCounter}`)}
          </strong>
        );
        i = close.endIdx + close.markerLen;
        continue;
      }
    }

    // 3. Backslash-escaped Markdown punctuation outside code (\*, \_, \#, \`, \[, \])
    if (
      text[i] === '\\' &&
      i + 1 < text.length &&
      '*_#`[]\\+-'.includes(text[i + 1])
    ) {
      buffer += text[i + 1];
      i += 2;
      continue;
    }

    // 4. Italic (*...*), requiring non-space inner bounds so C `*ptr` isn't misparsed
    if (
      text[i] === '*' &&
      text[i + 1] !== '*' &&
      i + 1 < text.length &&
      text[i + 1] !== ' ' &&
      text[i + 1] !== '\t'
    ) {
      const closeIdx = findMatchingItalicClose(text, i + 1);
      if (closeIdx !== -1) {
        flushBuffer();
        const inner = text.slice(i + 1, closeIdx);
        nodes.push(
          <em key={`${keyPrefix}-i-${tokenCounter++}`}>
            {renderInline(inner, `${keyPrefix}-ii-${tokenCounter}`)}
          </em>
        );
        i = closeIdx + 1;
        continue;
      }
    }

    // 5. Bracket source citation highlight e.g. [pointers-sample.pdf, p. 2]
    if (text[i] === '[') {
      const closeBracket = text.indexOf(']', i + 1);
      if (closeBracket !== -1) {
        const inner = text.slice(i + 1, closeBracket);
        if (CITATION_INNER_REGEX.test(inner)) {
          flushBuffer();
          nodes.push(
            <span
              key={`${keyPrefix}-cit-${tokenCounter++}`}
              className="ait-inline-cite"
            >
              [{inner}]
            </span>
          );
          i = closeBracket + 1;
          continue;
        }
      }
    }

    buffer += text[i];
    i += 1;
  }

  flushBuffer();
  return nodes;
}

function renderProseSegment(segment: string, keyPrefix: string): ReactNode[] {
  const lines = segment.split('\n');
  const blocks: ReactNode[] = [];
  let idx = 0;
  let blockKey = 0;

  while (idx < lines.length) {
    const line = lines[idx];
    const trimmed = line.trim();

    if (!trimmed) {
      idx += 1;
      continue;
    }

    // Heading (# .. #### or escaped \# ..)
    const headingMatch = trimmed.match(/^(?:\\)?(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2];
      const className = level <= 2 ? 'ait-md-h3' : 'ait-md-h4';
      blocks.push(
        <h3 key={`${keyPrefix}-h-${blockKey++}`} className={className}>
          {renderInline(headingText, `${keyPrefix}-hi-${blockKey}`)}
        </h3>
      );
      idx += 1;
      continue;
    }

    // Unordered list
    if (/^\s*(?:[-*]|\u2022)\s+/.test(line)) {
      const items: string[] = [];
      while (idx < lines.length && /^\s*(?:[-*]|\u2022)\s+/.test(lines[idx])) {
        items.push(lines[idx].replace(/^\s*(?:[-*]|\u2022)\s+/, ''));
        idx += 1;
      }
      blocks.push(
        <ul key={`${keyPrefix}-ul-${blockKey++}`} className="ait-md-list">
          {items.map((itemText, itemIdx) => (
            <li key={`${keyPrefix}-uli-${blockKey}-${itemIdx}`}>
              {renderInline(itemText, `${keyPrefix}-ulii-${blockKey}-${itemIdx}`)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Ordered list
    if (/^\s*\d+[.)]\s+/.test(line)) {
      const items: string[] = [];
      while (idx < lines.length && /^\s*\d+[.)]\s+/.test(lines[idx])) {
        items.push(lines[idx].replace(/^\s*\d+[.)]\s+/, ''));
        idx += 1;
      }
      blocks.push(
        <ol
          key={`${keyPrefix}-ol-${blockKey++}`}
          className="ait-md-list ait-md-olist"
        >
          {items.map((itemText, itemIdx) => (
            <li key={`${keyPrefix}-oli-${blockKey}-${itemIdx}`}>
              {renderInline(itemText, `${keyPrefix}-olii-${blockKey}-${itemIdx}`)}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (idx < lines.length && /^\s*>\s?/.test(lines[idx])) {
        quoteLines.push(lines[idx].replace(/^\s*>\s?/, ''));
        idx += 1;
      }
      blocks.push(
        <blockquote
          key={`${keyPrefix}-bq-${blockKey++}`}
          className="ait-md-quote"
        >
          {quoteLines.map((qLine, qIdx) => (
            <p key={`${keyPrefix}-bqp-${qIdx}`}>
              {renderInline(qLine, `${keyPrefix}-bqpi-${blockKey}-${qIdx}`)}
            </p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Regular paragraph (stop at blank line, heading, list, or blockquote)
    const paraLines: string[] = [];
    while (idx < lines.length) {
      const cur = lines[idx];
      if (!cur.trim()) break;
      if (
        /^(?:\\)?#{1,4}\s+/.test(cur.trim()) ||
        /^\s*(?:[-*]|\u2022)\s+/.test(cur) ||
        /^\s*\d+[.)]\s+/.test(cur) ||
        /^\s*>\s?/.test(cur)
      ) {
        break;
      }
      paraLines.push(cur);
      idx += 1;
    }

    blocks.push(
      <p key={`${keyPrefix}-p-${blockKey++}`} className="ait-md-p">
        {paraLines.map((pLine, pIdx) => (
          <span key={`${keyPrefix}-pl-${pIdx}`}>
            {renderInline(pLine, `${keyPrefix}-pli-${blockKey}-${pIdx}`)}
            {pIdx < paraLines.length - 1 ? <br /> : null}
          </span>
        ))}
      </p>
    );
  }

  return blocks;
}

/**
 * Lightweight, XSS-safe React Markdown renderer for Sage's replies.
 * Handles headings, bold (including accidentally escaped \*\*), italics,
 * prose backslash-escapes (\*), inline code, fenced code blocks, lists,
 * blockquotes, and [filename, p. N] citations.
 */
export function SageMarkdown({ content }: SageMarkdownProps) {
  const normalized = content.replace(/\r\n/g, '\n');
  const fenceRegex = /```([a-zA-Z0-9_-]*)\n?([\s\S]*?)```/g;
  const segments: ReactNode[] = [];
  let lastIndex = 0;
  let segKey = 0;

  let match = fenceRegex.exec(normalized);
  while (match !== null) {
    if (match.index > lastIndex) {
      const prose = normalized.slice(lastIndex, match.index);
      segments.push(...renderProseSegment(prose, `seg-${segKey++}`));
    }

    const lang = match[1]?.trim();
    const codeBody = match[2].replace(/\n$/, '');
    segments.push(
      <div key={`codewrap-${segKey++}`} className="ait-code-wrap">
        {lang && <span className="ait-code-lang">{lang}</span>}
        <pre className="ait-code-block">
          <code>{codeBody}</code>
        </pre>
      </div>
    );

    lastIndex = match.index + match[0].length;
    match = fenceRegex.exec(normalized);
  }

  if (lastIndex < normalized.length) {
    const trailingProse = normalized.slice(lastIndex);
    segments.push(...renderProseSegment(trailingProse, `seg-${segKey++}`));
  }

  return <div className="ait-md-root">{segments}</div>;
}
