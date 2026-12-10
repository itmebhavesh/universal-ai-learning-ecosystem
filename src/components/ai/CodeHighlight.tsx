import { Check, Copy } from 'lucide-react';
import { useState, type ReactNode } from 'react';

type TokenKind = 'plain' | 'kw' | 'str' | 'num' | 'cmt' | 'fn' | 'op';

interface CodeToken {
  kind: TokenKind;
  text: string;
}

const COMMON_KEYWORDS = new Set([
  'as',
  'async',
  'await',
  'break',
  'case',
  'catch',
  'char',
  'class',
  'const',
  'continue',
  'def',
  'default',
  'delete',
  'do',
  'double',
  'elif',
  'else',
  'enum',
  'export',
  'extends',
  'false',
  'finally',
  'float',
  'for',
  'from',
  'function',
  'if',
  'implements',
  'import',
  'in',
  'int',
  'interface',
  'is',
  'lambda',
  'let',
  'long',
  'namespace',
  'new',
  'None',
  'not',
  'null',
  'nullptr',
  'or',
  'pass',
  'private',
  'public',
  'return',
  'short',
  'signed',
  'sizeof',
  'static',
  'struct',
  'switch',
  'this',
  'throw',
  'true',
  'True',
  'False',
  'try',
  'type',
  'typedef',
  'typeof',
  'undefined',
  'unsigned',
  'using',
  'var',
  'void',
  'while',
  'with',
  'yield',
]);

const SQL_KEYWORDS = new Set([
  'SELECT',
  'FROM',
  'WHERE',
  'INSERT',
  'INTO',
  'VALUES',
  'UPDATE',
  'SET',
  'DELETE',
  'CREATE',
  'TABLE',
  'JOIN',
  'INNER',
  'LEFT',
  'RIGHT',
  'ON',
  'GROUP',
  'BY',
  'ORDER',
  'LIMIT',
  'AND',
  'OR',
  'NOT',
  'NULL',
  'AS',
  'PRIMARY',
  'KEY',
]);

function isIdentStart(ch: string): boolean {
  return /[A-Za-z_$]/.test(ch);
}

function isIdentPart(ch: string): boolean {
  return /[A-Za-z0-9_$]/.test(ch);
}

function tokenizeLine(line: string, lang: string): CodeToken[] {
  const lowerLang = lang.toLowerCase();
  const isHashCommentLang =
    lowerLang === 'py' ||
    lowerLang === 'python' ||
    lowerLang === 'bash' ||
    lowerLang === 'sh' ||
    lowerLang === 'zsh' ||
    lowerLang === 'yaml' ||
    lowerLang === 'yml';
  const isSqlLang = lowerLang === 'sql';
  const isCLike =
    !isHashCommentLang &&
    !isSqlLang &&
    lowerLang !== 'html' &&
    lowerLang !== 'xml';

  const tokens: CodeToken[] = [];
  let i = 0;

  while (i < line.length) {
    // Line comments (//, #, --)
    if (
      (isCLike && line.startsWith('//', i)) ||
      (isHashCommentLang && line[i] === '#') ||
      (isSqlLang && line.startsWith('--', i))
    ) {
      tokens.push({ kind: 'cmt', text: line.slice(i) });
      break;
    }

    // C/C++ preprocessor directives (#include, #define)
    if (
      (lowerLang === 'c' || lowerLang === 'cpp' || lowerLang === 'c++') &&
      i === 0 &&
      /^\s*#\s*[A-Za-z]+/.test(line)
    ) {
      const m = line.match(/^(\s*#\s*[A-Za-z_]+)/);
      if (m) {
        tokens.push({ kind: 'fn', text: m[1] });
        i += m[1].length;
        continue;
      }
    }

    // String literals ("...", '...', `...`)
    const ch = line[i];
    if (ch === '"' || ch === "'" || ch === '`') {
      let end = i + 1;
      while (end < line.length) {
        if (line[end] === '\\') {
          end += 2;
          continue;
        }
        if (line[end] === ch) {
          end += 1;
          break;
        }
        end += 1;
      }
      tokens.push({ kind: 'str', text: line.slice(i, end) });
      i = end;
      continue;
    }

    // Numeric literals
    if (/[0-9]/.test(ch) && (i === 0 || !isIdentPart(line[i - 1]))) {
      const numMatch = line.slice(i).match(/^(?:0x[0-9a-fA-F]+|\d+(?:\.\d+)?)/);
      if (numMatch) {
        tokens.push({ kind: 'num', text: numMatch[0] });
        i += numMatch[0].length;
        continue;
      }
    }

    // Identifiers, keywords, and function calls
    if (isIdentStart(ch)) {
      let end = i + 1;
      while (end < line.length && isIdentPart(line[end])) {
        end += 1;
      }
      const word = line.slice(i, end);
      const isFnCall = /^\s*\(/.test(line.slice(end));
      if (
        COMMON_KEYWORDS.has(word) ||
        (isSqlLang && SQL_KEYWORDS.has(word.toUpperCase()))
      ) {
        tokens.push({ kind: 'kw', text: word });
      } else if (isFnCall) {
        tokens.push({ kind: 'fn', text: word });
      } else {
        tokens.push({ kind: 'plain', text: word });
      }
      i = end;
      continue;
    }

    // Consume non-token punctuation cleanly
    tokens.push({ kind: 'plain', text: ch });
    i += 1;
  }

  return tokens;
}

function renderHighlightedCode(code: string, lang: string): ReactNode {
  if (!lang) return code;
  const lines = code.split('\n');
  return lines.map((line, lineIdx) => {
    const tokens = tokenizeLine(line, lang);
    return (
      <span key={`cl-${lineIdx}`} className="ait-code-line">
        {tokens.map((tok, tokIdx) =>
          tok.kind === 'plain' ? (
            tok.text
          ) : (
            <span key={`ct-${lineIdx}-${tokIdx}`} className={`ait-tok-${tok.kind}`}>
              {tok.text}
            </span>
          )
        )}
        {lineIdx < lines.length - 1 ? '\n' : ''}
      </span>
    );
  });
}

interface CodeBlockProps {
  code: string;
  lang?: string;
}

export function CodeBlock({ code, lang }: CodeBlockProps) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  return (
    <div className="ait-code-wrap">
      <div className="ait-code-header">
        <span className="ait-code-lang">{lang || 'code'}</span>
        <button
          type="button"
          className="ait-code-copy-btn"
          onClick={handleCopy}
          aria-label={copied ? 'Code copied' : 'Copy code block'}
        >
          {copied ? (
            <>
              <Check size={13} aria-hidden="true" />
              <span>Copied</span>
            </>
          ) : (
            <>
              <Copy size={13} aria-hidden="true" />
              <span>Copy</span>
            </>
          )}
        </button>
      </div>
      <pre className="ait-code-block">
        <code>{renderHighlightedCode(code, lang || '')}</code>
      </pre>
    </div>
  );
}
