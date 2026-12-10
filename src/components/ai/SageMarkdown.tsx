import type { ReactNode } from 'react';
import { CodeBlock } from './CodeHighlight';
import {
  normalizeAiMarkdown,
  normalizeMathText,
  sanitizeLinkUrl,
} from '../../utils/markdownFormat';

interface SageMarkdownProps {
  content: string;
}

const CITATION_INNER_REGEX =
  /^[^[\]]+\.(?:pdf|txt|md|c|cpp|h|py|js|ts)(?:,\s*p\.?\s*\d+(?:[-,]\s*\d+)*)?$/i;

const TABLE_DIVIDER_REGEX =
  /^\s*\|?(?:\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?\s*$/;

const HR_LINE_REGEX = /^\s*(?:([-*_])\s*){3,}$/;
const HEADING_LINE_REGEX = /^\s*(#{1,4})\s+(.+)$/;
const UNORDERED_ITEM_REGEX = /^(\s*)(?:[-*+]|\u2022)\s+(.*)$/;
const ORDERED_ITEM_REGEX = /^(\s*)\d+[.)]\s+(.*)$/;

function isAlphaNum(ch: string | undefined): boolean {
  return Boolean(ch && /[A-Za-z0-9]/.test(ch));
}

function getIndentWidth(rawIndent: string): number {
  let width = 0;
  for (const ch of rawIndent) {
    width += ch === '\t' ? 2 : 1;
  }
  return width;
}

/**
 * Renders normalized mathematical expressions with clean superscript/subscript React elements.
 */
function renderMathNodes(rawExpr: string, keyPrefix: string): ReactNode[] {
  const expr = normalizeMathText(rawExpr);
  const nodes: ReactNode[] = [];
  let buf = '';
  let i = 0;
  let k = 0;

  const flush = () => {
    if (!buf) return;
    nodes.push(buf);
    buf = '';
  };

  while (i < expr.length) {
    const ch = expr[i];
    if ((ch === '^' || ch === '_') && i + 1 < expr.length) {
      let script = '';
      let nextIdx = i + 1;

      if (expr[i + 1] === '{') {
        const closeBrace = expr.indexOf('}', i + 2);
        if (closeBrace !== -1) {
          script = expr.slice(i + 2, closeBrace);
          nextIdx = closeBrace + 1;
        }
      } else if (/[A-Za-z0-9+\-()]/.test(expr[i + 1])) {
        script = expr[i + 1];
        nextIdx = i + 2;
      }

      if (script) {
        flush();
        nodes.push(
          ch === '^' ? (
            <sup key={`${keyPrefix}-sup-${k++}`}>{script}</sup>
          ) : (
            <sub key={`${keyPrefix}-sub-${k++}`}>{script}</sub>
          )
        );
        i = nextIdx;
        continue;
      }
    }
    buf += ch;
    i += 1;
  }

  flush();
  return nodes;
}

function isClosingDelimiter(
  text: string,
  idx: number,
  marker: string,
  requireWordBoundary: boolean
): boolean {
  if (!text.startsWith(marker, idx)) return false;
  if (idx > 0 && text[idx - 1] === '\\') return false;
  if (idx > 0 && (text[idx - 1] === ' ' || text[idx - 1] === '\t')) return false;
  if (marker.length === 1 && text[idx + 1] === marker) return false;
  if (requireWordBoundary && isAlphaNum(text[idx + marker.length])) {
    return false;
  }
  return true;
}

function findClosingInlineDelimiter(
  text: string,
  startAfterOpen: number,
  marker: string,
  requireWordBoundary = false
): number {
  let i = startAfterOpen;
  while (i < text.length) {
    if (text[i] === '`') {
      const closeTick = text.indexOf('`', i + 1);
      if (closeTick !== -1) {
        i = closeTick + 1;
        continue;
      }
    }
    if (text[i] === '\\' && i + 1 < text.length) {
      i += 2;
      continue;
    }
    if (isClosingDelimiter(text, i, marker, requireWordBoundary)) {
      return i;
    }
    i += 1;
  }
  return -1;
}

function parseMarkdownLink(
  text: string,
  openBracketIdx: number
): { label: string; url: string; nextIdx: number } | null {
  let depth = 0;
  let closeBracket = -1;
  for (let i = openBracketIdx; i < text.length; i += 1) {
    if (text[i] === '\\') {
      i += 1;
      continue;
    }
    if (text[i] === '[') depth += 1;
    else if (text[i] === ']') {
      depth -= 1;
      if (depth === 0) {
        closeBracket = i;
        break;
      }
    }
  }
  if (closeBracket === -1 || text[closeBracket + 1] !== '(') return null;

  let parenDepth = 1;
  let closeParen = -1;
  for (let i = closeBracket + 2; i < text.length; i += 1) {
    if (text[i] === '\\') {
      i += 1;
      continue;
    }
    if (text[i] === '(') parenDepth += 1;
    else if (text[i] === ')') {
      parenDepth -= 1;
      if (parenDepth === 0) {
        closeParen = i;
        break;
      }
    }
  }
  if (closeParen === -1) return null;

  return {
    label: text.slice(openBracketIdx + 1, closeBracket),
    url: text.slice(closeBracket + 2, closeParen),
    nextIdx: closeParen + 1,
  };
}

function findInlineMathClose(text: string, startAfterOpen: number): number {
  for (let i = startAfterOpen; i < text.length; i += 1) {
    if (text[i] === '\n') return -1;
    if (text[i] === '\\') {
      i += 1;
      continue;
    }
    if (text[i] === '$' && text[i - 1] !== ' ' && text[i - 1] !== '\t') {
      if (text[i + 1] === '$' || /\d/.test(text[i + 1] || '')) return -1;
      return i;
    }
  }
  return -1;
}

function looksLikeCurrencySpan(inner: string): boolean {
  const trimmed = inner.trim();
  if (!trimmed) return true;
  if (/^\d+(?:[.,]\d+)?$/.test(trimmed)) return true;
  if (/^\d+(?:[.,]\d+)?\s+(?:and|or|to)\s+/i.test(trimmed)) return true;
  return false;
}

function renderInline(
  text: string,
  keyPrefix: string,
  depth = 0
): ReactNode[] {
  if (depth > 6) return [text];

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
    // 1. Inline code spans (``...`` or `...`)
    if (text[i] === '`') {
      const isDouble = text.startsWith('``', i);
      const tickStr = isDouble ? '``' : '`';
      const closeIdx = text.indexOf(tickStr, i + tickStr.length);
      if (closeIdx !== -1 && closeIdx > i + tickStr.length) {
        flushBuffer();
        nodes.push(
          <code
            key={`${keyPrefix}-code-${tokenCounter++}`}
            className="ait-inline-code"
          >
            {text.slice(i + tickStr.length, closeIdx).trim()}
          </code>
        );
        i = closeIdx + tickStr.length;
        continue;
      }
    }

    // 2. Inline math: \( ... \)
    if (text.startsWith('\\(', i)) {
      const closeMath = text.indexOf('\\)', i + 2);
      if (closeMath !== -1 && closeMath > i + 2) {
        flushBuffer();
        const innerMath = text.slice(i + 2, closeMath);
        nodes.push(
          <span
            key={`${keyPrefix}-math-${tokenCounter++}`}
            className="ait-inline-math"
          >
            {renderMathNodes(innerMath, `${keyPrefix}-m-${tokenCounter}`)}
          </span>
        );
        i = closeMath + 2;
        continue;
      }
    }

    // 3. Inline math: $ ... $ (preserving currency like $50 or "$5 or $10")
    if (
      text[i] === '$' &&
      text[i + 1] !== '$' &&
      (i === 0 || text[i - 1] !== '\\') &&
      i + 1 < text.length &&
      text[i + 1] !== ' ' &&
      text[i + 1] !== '\t'
    ) {
      const closeDollar = findInlineMathClose(text, i + 1);
      if (closeDollar !== -1) {
        const innerMath = text.slice(i + 1, closeDollar);
        if (!looksLikeCurrencySpan(innerMath)) {
          flushBuffer();
          nodes.push(
            <span
              key={`${keyPrefix}-math-${tokenCounter++}`}
              className="ait-inline-math"
            >
              {renderMathNodes(innerMath, `${keyPrefix}-m-${tokenCounter}`)}
            </span>
          );
          i = closeDollar + 1;
          continue;
        }
      }
    }

    // 4. Triple emphasis (***...*** or word-bounded ___...___)
    if (text.startsWith('***', i) || (text.startsWith('___', i) && !isAlphaNum(text[i - 1]))) {
      const marker = text.startsWith('***', i) ? '***' : '___';
      const closeIdx = findClosingInlineDelimiter(
        text,
        i + 3,
        marker,
        marker === '___'
      );
      if (closeIdx !== -1 && closeIdx > i + 3) {
        flushBuffer();
        const inner = text.slice(i + 3, closeIdx);
        nodes.push(
          <strong key={`${keyPrefix}-bi-${tokenCounter++}`}>
            <em>{renderInline(inner, `${keyPrefix}-bi-in-${tokenCounter}`, depth + 1)}</em>
          </strong>
        );
        i = closeIdx + 3;
        continue;
      }
    }

    // 5. Bold (**...**, \*\*...\*\*, or word-bounded __...__)
    const isEscapedBold = text.startsWith('\\*\\*', i);
    const isDoubleStar = !isEscapedBold && text.startsWith('**', i);
    const isDoubleUnder =
      !isEscapedBold &&
      !isDoubleStar &&
      text.startsWith('__', i) &&
      !isAlphaNum(text[i - 1]);

    if (isEscapedBold || isDoubleStar || isDoubleUnder) {
      const openLen = isEscapedBold ? 4 : 2;
      const closeMarker = isDoubleUnder ? '__' : '**';
      let closeIdx = findClosingInlineDelimiter(
        text,
        i + openLen,
        closeMarker,
        isDoubleUnder
      );
      let closeLen = 2;
      if (closeIdx === -1 && isEscapedBold) {
        closeIdx = findClosingInlineDelimiter(text, i + openLen, '\\*\\*', false);
        closeLen = 4;
      }
      if (closeIdx !== -1 && closeIdx > i + openLen) {
        flushBuffer();
        const inner = text.slice(i + openLen, closeIdx);
        nodes.push(
          <strong key={`${keyPrefix}-b-${tokenCounter++}`}>
            {renderInline(inner, `${keyPrefix}-b-in-${tokenCounter}`, depth + 1)}
          </strong>
        );
        i = closeIdx + closeLen;
        continue;
      }
    }

    // 6. Strikethrough (~~...~~)
    if (text.startsWith('~~', i)) {
      const closeIdx = findClosingInlineDelimiter(text, i + 2, '~~', false);
      if (closeIdx !== -1 && closeIdx > i + 2) {
        flushBuffer();
        const inner = text.slice(i + 2, closeIdx);
        nodes.push(
          <del key={`${keyPrefix}-del-${tokenCounter++}`}>
            {renderInline(inner, `${keyPrefix}-del-in-${tokenCounter}`, depth + 1)}
          </del>
        );
        i = closeIdx + 2;
        continue;
      }
    }

    // 7. Backslash escapes (\*, \_, \#, \`, \[, \], \$, \\, etc.)
    if (
      text[i] === '\\' &&
      i + 1 < text.length &&
      '*_#`[]\\+-$|{}'.includes(text[i + 1])
    ) {
      buffer += text[i + 1];
      i += 2;
      continue;
    }

    // 8. Italic (*...* or word-bounded _..._, protecting C `*ptr` & `Lab_04_Swap.c`)
    const isStarItalic =
      text[i] === '*' &&
      text[i + 1] !== '*' &&
      i + 1 < text.length &&
      text[i + 1] !== ' ' &&
      text[i + 1] !== '\t';
    const isUnderItalic =
      text[i] === '_' &&
      text[i + 1] !== '_' &&
      !isAlphaNum(text[i - 1]) &&
      i + 1 < text.length &&
      text[i + 1] !== ' ' &&
      text[i + 1] !== '\t';

    if (isStarItalic || isUnderItalic) {
      const marker = isUnderItalic ? '_' : '*';
      const closeIdx = findClosingInlineDelimiter(
        text,
        i + 1,
        marker,
        isUnderItalic
      );
      if (closeIdx !== -1 && closeIdx > i + 1) {
        flushBuffer();
        const inner = text.slice(i + 1, closeIdx);
        nodes.push(
          <em key={`${keyPrefix}-i-${tokenCounter++}`}>
            {renderInline(inner, `${keyPrefix}-i-in-${tokenCounter}`, depth + 1)}
          </em>
        );
        i = closeIdx + 1;
        continue;
      }
    }

    // 9. Links ([label](url)) and document citations ([filename.pdf, p. N])
    if (text[i] === '[') {
      const link = parseMarkdownLink(text, i);
      if (link) {
        flushBuffer();
        const safeUrl = sanitizeLinkUrl(link.url);
        if (safeUrl) {
          nodes.push(
            <a
              key={`${keyPrefix}-a-${tokenCounter++}`}
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ait-md-link"
            >
              {renderInline(link.label, `${keyPrefix}-al-${tokenCounter}`, depth + 1)}
            </a>
          );
        } else {
          // Dangerous or invalid scheme rendered strictly as harmless text
          nodes.push(link.label);
        }
        i = link.nextIdx;
        continue;
      }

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

    // 10. Safe auto-linking for bare https:// or http:// URLs in prose
    if (
      (text.startsWith('https://', i) || text.startsWith('http://', i)) &&
      (i === 0 || /[\s(]/.test(text[i - 1]))
    ) {
      const urlMatch = text.slice(i).match(/^https?:\/\/[^\s<>()]+/);
      if (urlMatch) {
        let rawUrl = urlMatch[0];
        let trailing = '';
        while (/[.,;:!?]$/.test(rawUrl)) {
          trailing = rawUrl.slice(-1) + trailing;
          rawUrl = rawUrl.slice(0, -1);
        }
        const safeUrl = sanitizeLinkUrl(rawUrl);
        if (safeUrl) {
          flushBuffer();
          nodes.push(
            <a
              key={`${keyPrefix}-url-${tokenCounter++}`}
              href={safeUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="ait-md-link"
            >
              {rawUrl}
            </a>
          );
          buffer += trailing;
          i += urlMatch[0].length;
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

type CellAlign = 'left' | 'center' | 'right';

function splitTableCells(rowLine: string): string[] {
  let trimmed = rowLine.trim();
  if (trimmed.startsWith('|')) trimmed = trimmed.slice(1);
  if (trimmed.endsWith('|') && !trimmed.endsWith('\\|')) {
    trimmed = trimmed.slice(0, -1);
  }
  const cells: string[] = [];
  let current = '';
  for (let i = 0; i < trimmed.length; i += 1) {
    if (trimmed[i] === '\\' && trimmed[i + 1] === '|') {
      current += '|';
      i += 1;
      continue;
    }
    if (trimmed[i] === '|') {
      cells.push(current.trim());
      current = '';
      continue;
    }
    current += trimmed[i];
  }
  cells.push(current.trim());
  return cells;
}

function parseTableAlignments(dividerLine: string): CellAlign[] {
  return splitTableCells(dividerLine).map((cell) => {
    const left = cell.startsWith(':');
    const right = cell.endsWith(':');
    if (left && right) return 'center';
    if (right) return 'right';
    return 'left';
  });
}

function isTableStart(lines: string[], idx: number): boolean {
  if (idx + 1 >= lines.length) return false;
  return lines[idx].includes('|') && TABLE_DIVIDER_REGEX.test(lines[idx + 1]);
}

interface ParsedListItem {
  textParts: string[];
  taskState: 'checked' | 'unchecked' | null;
  children: Array<{ ordered: boolean; items: ParsedListItem[] }>;
}

function matchListLine(line: string): {
  ordered: boolean;
  indent: number;
  text: string;
} | null {
  const ulMatch = line.match(UNORDERED_ITEM_REGEX);
  if (ulMatch) {
    return {
      ordered: false,
      indent: getIndentWidth(ulMatch[1]),
      text: ulMatch[2],
    };
  }
  const olMatch = line.match(ORDERED_ITEM_REGEX);
  if (olMatch) {
    return {
      ordered: true,
      indent: getIndentWidth(olMatch[1]),
      text: olMatch[2],
    };
  }
  return null;
}

function parseListBlock(
  lines: string[],
  startIdx: number,
  expectedIndent: number,
  expectedOrdered: boolean
): { items: ParsedListItem[]; nextIdx: number } {
  const items: ParsedListItem[] = [];
  let idx = startIdx;

  while (idx < lines.length) {
    const line = lines[idx];
    if (!line.trim()) {
      // Allow single blank line between list items only if list continues at >= expectedIndent
      if (idx + 1 < lines.length) {
        const nextList = matchListLine(lines[idx + 1]);
        if (nextList && nextList.indent >= expectedIndent && nextList.ordered === expectedOrdered) {
          idx += 1;
          continue;
        }
      }
      break;
    }

    const parsed = matchListLine(line);
    if (!parsed) {
      // Continuation text indented beneath the current item
      const lineIndent = getIndentWidth((line.match(/^(\s*)/) || ['', ''])[1]);
      if (
        items.length > 0 &&
        lineIndent > expectedIndent &&
        !HEADING_LINE_REGEX.test(line) &&
        !HR_LINE_REGEX.test(line) &&
        !isTableStart(lines, idx)
      ) {
        items[items.length - 1].textParts.push(line.trim());
        idx += 1;
        continue;
      }
      break;
    }

    if (parsed.indent < expectedIndent) {
      break;
    }

    if (parsed.indent > expectedIndent) {
      if (items.length === 0) {
        break;
      }
      const child = parseListBlock(lines, idx, parsed.indent, parsed.ordered);
      items[items.length - 1].children.push({
        ordered: parsed.ordered,
        items: child.items,
      });
      idx = child.nextIdx;
      continue;
    }

    if (parsed.ordered !== expectedOrdered) {
      break;
    }

    let itemBody = parsed.text;
    let taskState: 'checked' | 'unchecked' | null = null;
    const taskMatch = itemBody.match(/^\[(x|X| )\]\s+(.*)$/);
    if (taskMatch) {
      taskState = taskMatch[1].toLowerCase() === 'x' ? 'checked' : 'unchecked';
      itemBody = taskMatch[2];
    }

    items.push({
      textParts: [itemBody],
      taskState,
      children: [],
    });
    idx += 1;
  }

  return { items, nextIdx: idx };
}

function renderListNode(
  ordered: boolean,
  items: ParsedListItem[],
  keyPrefix: string,
  nestDepth = 0
): ReactNode {
  const Tag = ordered ? 'ol' : 'ul';
  const className = [
    'ait-md-list',
    ordered ? 'ait-md-olist' : 'ait-md-ulist',
    nestDepth > 0 ? `ait-md-nested ait-md-depth-${Math.min(nestDepth, 2)}` : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <Tag key={keyPrefix} className={className}>
      {items.map((item, itemIdx) => (
        <li key={`${keyPrefix}-li-${itemIdx}`}>
          <span className="ait-md-li-text">
            {item.taskState !== null && (
              <span
                className={`ait-md-task ${item.taskState}`}
                aria-label={item.taskState === 'checked' ? 'Completed' : 'To do'}
              >
                {item.taskState === 'checked' ? '✓' : ''}
              </span>
            )}
            {renderInline(
              item.textParts.join(' '),
              `${keyPrefix}-t-${itemIdx}`
            )}
          </span>
          {item.children.map((child, childIdx) =>
            renderListNode(
              child.ordered,
              child.items,
              `${keyPrefix}-sub-${itemIdx}-${childIdx}`,
              nestDepth + 1
            )
          )}
        </li>
      ))}
    </Tag>
  );
}

function renderProseBlocks(lines: string[], keyPrefix: string): ReactNode[] {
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

    // 1. Standalone block math $$ ... $$ or \[ ... \]
    if (trimmed.startsWith('$$') || trimmed.startsWith('\\[')) {
      const isBracket = trimmed.startsWith('\\[');
      const openTok = isBracket ? '\\[' : '$$';
      const closeTok = isBracket ? '\\]' : '$$';
      const afterOpen = trimmed.slice(openTok.length);

      if (afterOpen.includes(closeTok) && afterOpen.trim().length > closeTok.length) {
        const inner = afterOpen.slice(0, afterOpen.lastIndexOf(closeTok)).trim();
        blocks.push(
          <div key={`${keyPrefix}-mblk-${blockKey++}`} className="ait-math-block">
            {renderMathNodes(inner, `${keyPrefix}-mb-${blockKey}`)}
          </div>
        );
        idx += 1;
        continue;
      }

      let closeLineIdx = -1;
      for (let j = idx + 1; j < lines.length; j += 1) {
        if (lines[j].trim().includes(closeTok)) {
          closeLineIdx = j;
          break;
        }
      }
      if (closeLineIdx !== -1) {
        const mathLines = lines
          .slice(idx, closeLineIdx + 1)
          .join('\n')
          .replace(openTok, '')
          .replace(closeTok, '')
          .trim();
        blocks.push(
          <div key={`${keyPrefix}-mblk-${blockKey++}`} className="ait-math-block">
            {renderMathNodes(mathLines, `${keyPrefix}-mb-${blockKey}`)}
          </div>
        );
        idx = closeLineIdx + 1;
        continue;
      }
    }

    // 2. Horizontal rule (---, ***, ___)
    if (HR_LINE_REGEX.test(trimmed)) {
      blocks.push(<hr key={`${keyPrefix}-hr-${blockKey++}`} className="ait-md-hr" />);
      idx += 1;
      continue;
    }

    // 3. Headings (H1 - H4)
    const headingMatch = trimmed.match(HEADING_LINE_REGEX);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const headingText = headingMatch[2].trim();
      const inlineNodes = renderInline(headingText, `${keyPrefix}-hi-${blockKey}`);
      if (level === 1) {
        blocks.push(
          <h1 key={`${keyPrefix}-h1-${blockKey++}`} className="ait-md-h1">
            {inlineNodes}
          </h1>
        );
      } else if (level === 2) {
        blocks.push(
          <h2 key={`${keyPrefix}-h2-${blockKey++}`} className="ait-md-h2">
            {inlineNodes}
          </h2>
        );
      } else if (level === 3) {
        blocks.push(
          <h3 key={`${keyPrefix}-h3-${blockKey++}`} className="ait-md-h3">
            {inlineNodes}
          </h3>
        );
      } else {
        blocks.push(
          <h4 key={`${keyPrefix}-h4-${blockKey++}`} className="ait-md-h4">
            {inlineNodes}
          </h4>
        );
      }
      idx += 1;
      continue;
    }

    // 4. Markdown Table
    if (isTableStart(lines, idx)) {
      const headers = splitTableCells(lines[idx]);
      const alignments = parseTableAlignments(lines[idx + 1]);
      idx += 2;
      const rows: string[][] = [];
      while (
        idx < lines.length &&
        lines[idx].trim() &&
        lines[idx].includes('|') &&
        !HEADING_LINE_REGEX.test(lines[idx])
      ) {
        rows.push(splitTableCells(lines[idx]));
        idx += 1;
      }
      const curKey = blockKey++;
      blocks.push(
        <div key={`${keyPrefix}-tblwrap-${curKey}`} className="ait-table-wrap">
          <table className="ait-md-table">
            <thead>
              <tr>
                {headers.map((cell, cIdx) => (
                  <th
                    key={`${keyPrefix}-th-${curKey}-${cIdx}`}
                    style={{ textAlign: alignments[cIdx] || 'left' }}
                  >
                    {renderInline(cell, `${keyPrefix}-thi-${curKey}-${cIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            {rows.length > 0 && (
              <tbody>
                {rows.map((row, rIdx) => (
                  <tr key={`${keyPrefix}-tr-${curKey}-${rIdx}`}>
                    {headers.map((_, cIdx) => (
                      <td
                        key={`${keyPrefix}-td-${curKey}-${rIdx}-${cIdx}`}
                        style={{ textAlign: alignments[cIdx] || 'left' }}
                      >
                        {renderInline(
                          row[cIdx] ?? '',
                          `${keyPrefix}-tdi-${curKey}-${rIdx}-${cIdx}`
                        )}
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            )}
          </table>
        </div>
      );
      continue;
    }

    // 5. Ordered / Unordered Nested List
    const listStart = matchListLine(line);
    if (listStart) {
      const parsed = parseListBlock(
        lines,
        idx,
        listStart.indent,
        listStart.ordered
      );
      blocks.push(
        renderListNode(
          listStart.ordered,
          parsed.items,
          `${keyPrefix}-lst-${blockKey++}`,
          0
        )
      );
      idx = parsed.nextIdx;
      continue;
    }

    // 6. Blockquote (recursively renders headings, lists, and paragraphs inside quotes)
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (idx < lines.length && /^\s*>\s?/.test(lines[idx])) {
        quoteLines.push(lines[idx].replace(/^\s*>\s?/, ''));
        idx += 1;
      }
      const curKey = blockKey++;
      blocks.push(
        <blockquote key={`${keyPrefix}-bq-${curKey}`} className="ait-md-quote">
          {renderProseBlocks(quoteLines, `${keyPrefix}-bqi-${curKey}`)}
        </blockquote>
      );
      continue;
    }

    // 7. Regular Paragraph
    const paraLines: string[] = [];
    while (idx < lines.length) {
      const cur = lines[idx];
      const curTrim = cur.trim();
      if (!curTrim) break;
      if (
        curTrim.startsWith('$$') ||
        curTrim.startsWith('\\[') ||
        HR_LINE_REGEX.test(curTrim) ||
        HEADING_LINE_REGEX.test(curTrim) ||
        isTableStart(lines, idx) ||
        matchListLine(cur) !== null ||
        /^\s*>\s?/.test(cur)
      ) {
        break;
      }
      paraLines.push(cur);
      idx += 1;
    }

    const curKey = blockKey++;
    blocks.push(
      <p key={`${keyPrefix}-p-${curKey}`} className="ait-md-p">
        {paraLines.map((pLine, pIdx) => (
          <span key={`${keyPrefix}-pl-${pIdx}`}>
            {renderInline(pLine, `${keyPrefix}-pli-${curKey}-${pIdx}`)}
            {pIdx < paraLines.length - 1 ? <br /> : null}
          </span>
        ))}
      </p>
    );
  }

  return blocks;
}

type Segment =
  | { type: 'prose'; lines: string[] }
  | { type: 'code'; lang: string; code: string };

function splitFencedCodeSegments(normalizedText: string): Segment[] {
  const lines = normalizedText.split('\n');
  const segments: Segment[] = [];
  let proseLines: string[] = [];
  let activeFence: { markerChar: '`' | '~'; minLen: number; lang: string } | null =
    null;
  let codeLines: string[] = [];

  const flushProse = () => {
    if (proseLines.length === 0) return;
    segments.push({ type: 'prose', lines: proseLines });
    proseLines = [];
  };

  for (const line of lines) {
    if (!activeFence) {
      const openMatch = line.match(/^\s*(`{3,}|~{3,})([a-zA-Z0-9_+-]*)\s*$/);
      if (openMatch) {
        flushProse();
        activeFence = {
          markerChar: openMatch[1][0] as '`' | '~',
          minLen: openMatch[1].length,
          lang: openMatch[2] || '',
        };
        codeLines = [];
        continue;
      }
      proseLines.push(line);
    } else {
      const closeRe =
        activeFence.markerChar === '`'
          ? new RegExp(`^\\s*\`{${activeFence.minLen},}\\s*$`)
          : new RegExp(`^\\s*~{${activeFence.minLen},}\\s*$`);
      if (closeRe.test(line)) {
        segments.push({
          type: 'code',
          lang: activeFence.lang,
          code: codeLines.join('\n'),
        });
        codeLines = [];
        activeFence = null;
      } else {
        codeLines.push(line);
      }
    }
  }

  if (activeFence) {
    segments.push({
      type: 'code',
      lang: activeFence.lang,
      code: codeLines.join('\n'),
    });
  } else {
    flushProse();
  }

  return segments;
}

/**
 * Shared, XSS-safe ChatGPT-style Markdown renderer for Sage AI Teacher.
 * Used identically for Gemini, OpenRouter, and Safe Demo responses.
 */
export function SageMarkdown({ content }: SageMarkdownProps) {
  try {
    const normalized = normalizeAiMarkdown(content);
    if (!normalized) {
      return <div className="ait-md-root" />;
    }

    const segments = splitFencedCodeSegments(normalized);
    return (
      <div className="ait-md-root">
        {segments.map((seg, idx) =>
          seg.type === 'code' ? (
            <CodeBlock
              key={`seg-code-${idx}`}
              lang={seg.lang}
              code={seg.code}
            />
          ) : (
            renderProseBlocks(seg.lines, `seg-prose-${idx}`)
          )
        )}
      </div>
    );
  } catch {
    // Fallback guarantee: malformed Markdown can never crash the chat UI
    return <div className="ait-md-root ait-msg-prewrap">{String(content || '')}</div>;
  }
}
